/**
 * AI providers and the fallback chain (ported from the prototype). Every provider in the chain speaks the OpenAI chat
 * completions protocol, so one fetch-based adapter covers all of them. The chain moves on before the first token on
 * any failure (429, 5xx, a wrong model name, a timeout, a network error); after the first token the answer is
 * committed to that provider. A provider that failed 3 times in a row is skipped for 10 minutes (per server instance).
 */
/** The environment variables the chain reads (process.env in the server). */
export type Env = Partial<Record<"AI_CHAIN" | "AI_LOCAL_URL" | "GEMINI_API_KEY" | "GROQ_API_KEY" | "CLOUDFLARE_ACCOUNT_ID" | "CLOUDFLARE_API_TOKEN" | "OPENROUTER_API_KEY", string>>;

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export type Provider = { name: string; model: string; baseUrl: string; apiKey: string };

/** Models are configuration (env AI_CHAIN); these are the defaults, checked against the providers in 2026-10. */
export const DEFAULT_CHAIN = "gemini:gemini-flash-lite-latest,groq:openai/gpt-oss-120b,cloudflare:@cf/openai/gpt-oss-120b,openrouter:openai/gpt-oss-120b:free";

const ENDPOINTS: Record<string, (env: Env) => { baseUrl: string; apiKey?: string }> = {
  gemini: (e) => ({ baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", apiKey: e.GEMINI_API_KEY }),
  groq: (e) => ({ baseUrl: "https://api.groq.com/openai/v1", apiKey: e.GROQ_API_KEY }),
  cloudflare: (e) => ({ baseUrl: `https://api.cloudflare.com/client/v4/accounts/${e.CLOUDFLARE_ACCOUNT_ID}/ai/v1`, apiKey: e.CLOUDFLARE_ACCOUNT_ID && e.CLOUDFLARE_API_TOKEN }),
  openrouter: (e) => ({ baseUrl: "https://openrouter.ai/api/v1", apiKey: e.OPENROUTER_API_KEY }),
  // Any OpenAI-compatible server without a key: Ollama (http://localhost:11434/v1), LM Studio, a fake one in e2e.
  local: (e) => ({ baseUrl: e.AI_LOCAL_URL ?? "", apiKey: e.AI_LOCAL_URL && "local" }),
};

/** The chain entries in order; `apiKey` is empty for a provider whose keys are not set (it is skipped). */
export const chainOf = (env: Env): Provider[] => {
  return (env.AI_CHAIN || DEFAULT_CHAIN).split(",").flatMap((entry) => {
    const [name = "", ...model] = entry.trim().split(":");
    const endpoint = ENDPOINTS[name];
    if (!endpoint || !model.length) return [];
    const { baseUrl, apiKey } = endpoint(env);
    return [{ name, model: model.join(":"), baseUrl, apiKey: apiKey ?? "" }];
  });
};

export const TIMEOUT_MS = 15_000;
const BREAKER_FAILURES = 3;
const BREAKER_MS = 10 * 60_000;
const breaker = new Map<string, { failures: number; openUntil: number }>();

export const breakerOpen = (p: Provider, now = Date.now()) => (breaker.get(p.name)?.openUntil ?? 0) > now;
export const resetBreaker = () => breaker.clear();

const recordFailure = (p: Provider, now: number) => {
  const state = breaker.get(p.name) ?? { failures: 0, openUntil: 0 };
  state.failures++;
  if (state.failures >= BREAKER_FAILURES) Object.assign(state, { failures: 0, openUntil: now + BREAKER_MS });
  breaker.set(p.name, state);
};

type Options = { fetch?: typeof fetch; now?: () => number; timeoutMs?: number; maxTokens?: number };

/** Starts a streamed answer with the first provider that produces a token; null when every provider failed. */
export const startChat = async (providers: Provider[], messages: ChatMessage[], options: Options = {}): Promise<{ provider: string; stream: ReadableStream<Uint8Array> } | null> => {
  const now = options.now ?? Date.now;
  for (const p of providers) {
    if (!p.apiKey || breakerOpen(p, now())) continue;
    try {
      const stream = await open(p, messages, options);
      breaker.delete(p.name);
      return { provider: `${p.name}:${p.model}`, stream };
    } catch {
      recordFailure(p, now());
    }
  }
  return null;
};

const open = async (p: Provider, messages: ChatMessage[], { fetch: doFetch = fetch, timeoutMs = TIMEOUT_MS, maxTokens = 1024 }: Options): Promise<ReadableStream<Uint8Array>> => {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const response = await doFetch(`${p.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${p.apiKey}` },
      body: JSON.stringify({ model: p.model, messages, stream: true, max_tokens: maxTokens, temperature: 0.3 }),
      signal: abort.signal,
    });
    if (!response.ok || !response.body) throw new Error(`${p.name}: HTTP ${response.status}`);
    const tokens = deltas(response.body);
    let first = "";
    while (!first) {
      const next = await tokens.read();
      if (next.done) throw new Error(`${p.name}: no answer`);
      first = next.value;
    }
    clearTimeout(timer); // the answer has started: a long answer is not cut by the first-token timeout
    const encoder = new TextEncoder();
    let pending: string | null = first;
    return new ReadableStream({
      async pull(controller) {
        if (pending !== null) {
          controller.enqueue(encoder.encode(pending));
          pending = null;
          return;
        }
        try {
          const next = await tokens.read();
          if (next.done) controller.close();
          else controller.enqueue(encoder.encode(next.value));
        } catch {
          controller.close(); // a provider failing mid-answer ends the answer; it cannot move to another one
        }
      },
      cancel: () => abort.abort(),
    });
  } catch (error) {
    clearTimeout(timer);
    abort.abort();
    throw error;
  }
};

/** Text deltas from an OpenAI-style server-sent event stream; the stream ends at [DONE]. */
const deltas = (body: ReadableStream<Uint8Array>): ReadableStreamDefaultReader<string> => {
  let buffer = "";
  const events = new TransformStream<string, string>({
    transform(chunk, controller) {
      buffer += chunk;
      let end: number;
      while ((end = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, end).trim();
        buffer = buffer.slice(end + 1);
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") return controller.terminate();
        const text = (JSON.parse(data) as { choices?: { delta?: { content?: string | null } }[] }).choices?.[0]?.delta?.content;
        if (text) controller.enqueue(text);
      }
    },
  });
  return body.pipeThrough(new TextDecoderStream() as unknown as TransformStream<Uint8Array, string>).pipeThrough(events).getReader();
};
