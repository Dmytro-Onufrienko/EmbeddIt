import { afterEach, describe, expect, it } from "vitest";
import { breakerOpen, chainOf, DEFAULT_CHAIN, type Env, type Provider, resetBreaker, startChat } from "./providers.ts";

const provider = (name: string): Provider => ({ name, model: "m", baseUrl: `https://${name}.test/v1`, apiKey: "key" });
const sse = (...tokens: string[]) => tokens.map((t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`).join("") + "data: [DONE]\n\n";
const body = (text: string) => new Response(new ReadableStream({ start: (c) => (c.enqueue(new TextEncoder().encode(text)), c.close()) }));
const read = async (stream: ReadableStream<Uint8Array>) => new Response(stream).text();
const messages = [{ role: "user" as const, content: "hi" }];

/** A fetch that answers per provider host: a Response, an error to throw, or "hang" (never answers until aborted). */
const fakeFetch = (plan: Record<string, Response | Error | "hang">) => {
  const calls: string[] = [];
  const fn = (async (url: string | URL | Request, init?: RequestInit) => {
    const host = new URL(String(url)).hostname.split(".")[0]!;
    calls.push(host);
    const step = plan[host];
    if (step === "hang") return new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))));
    if (step instanceof Error) throw step;
    return step ?? new Response("not found", { status: 404 });
  }) as typeof fetch;
  return { fn, calls };
};

afterEach(resetBreaker);

describe("startChat", () => {
  it("streams the first provider's answer", async () => {
    const { fn, calls } = fakeFetch({ a: body(sse("Hel", "lo")) });
    const chat = await startChat([provider("a"), provider("b")], messages, { fetch: fn });
    expect(chat?.provider).toBe("a:m");
    expect(await read(chat!.stream)).toBe("Hello");
    expect(calls).toEqual(["a"]);
  });

  it.each([
    ["429", new Response("slow down", { status: 429 })],
    ["5xx", new Response("oops", { status: 503 })],
    ["a wrong model (404)", new Response("no such model", { status: 404 })],
    ["a network error", new Error("ECONNRESET")],
    ["an empty answer", body("data: [DONE]\n\n")],
  ])("falls back on %s", async (_, failure) => {
    const { fn, calls } = fakeFetch({ a: failure, b: body(sse("from b")) });
    const chat = await startChat([provider("a"), provider("b")], messages, { fetch: fn });
    expect(chat?.provider).toBe("b:m");
    expect(await read(chat!.stream)).toBe("from b");
    expect(calls).toEqual(["a", "b"]);
  });

  it("falls back on a timeout before the first token", async () => {
    const { fn } = fakeFetch({ a: "hang", b: body(sse("ok")) });
    const chat = await startChat([provider("a"), provider("b")], messages, { fetch: fn, timeoutMs: 20 });
    expect(chat?.provider).toBe("b:m");
  });

  it("returns null when every provider fails, and skips providers without keys", async () => {
    const { fn, calls } = fakeFetch({ a: new Response("", { status: 500 }) });
    expect(await startChat([provider("a"), { ...provider("b"), apiKey: "" }], messages, { fetch: fn })).toBeNull();
    expect(calls).toEqual(["a"]);
  });

  it("opens the breaker after 3 failures in a row and closes it after 10 minutes", async () => {
    let now = 1_000_000;
    const { fn, calls } = fakeFetch({ a: new Error("down") });
    for (let i = 0; i < 3; i++) await startChat([provider("a")], messages, { fetch: fn, now: () => now });
    expect(breakerOpen(provider("a"), now)).toBe(true);
    await startChat([provider("a")], messages, { fetch: fn, now: () => now });
    expect(calls).toHaveLength(3);
    now += 10 * 60_000 + 1;
    await startChat([provider("a")], messages, { fetch: fn, now: () => now });
    expect(calls).toHaveLength(4);
  });

  it("keeps the provider after the first token: a failure mid-answer ends the answer", async () => {
    let sent = 0;
    const broken = new Response(
      new ReadableStream({
        pull(c) {
          if (sent++) c.error(new Error("connection lost"));
          else c.enqueue(new TextEncoder().encode(sse("partial").replace("data: [DONE]\n\n", "")));
        },
      }),
    );
    const { fn, calls } = fakeFetch({ a: broken, b: body(sse("other")) });
    const chat = await startChat([provider("a"), provider("b")], messages, { fetch: fn });
    expect(await read(chat!.stream)).toBe("partial");
    expect(calls).toEqual(["a"]);
  });

  it("parses events split across chunks and ignores non-content events", async () => {
    const text = `: comment\n\ndata: {"choices":[{"delta":{"role":"assistant"}}]}\n\n${sse("a", "b")}`;
    const chunks = [text.slice(0, 7), text.slice(7, 60), text.slice(60)];
    const split = new Response(new ReadableStream({ start: (c) => (chunks.forEach((x) => c.enqueue(new TextEncoder().encode(x))), c.close()) }));
    const chat = await startChat([provider("a")], messages, { fetch: fakeFetch({ a: split }).fn });
    expect(await read(chat!.stream)).toBe("ab");
  });
});

describe("chainOf", () => {
  const env: Env = {};
  it("uses the default chain and marks providers without keys", () => {
    const chain = chainOf({ ...env, GROQ_API_KEY: "g" });
    expect(chain.map((p) => p.name)).toEqual(DEFAULT_CHAIN.split(",").map((e) => e.split(":")[0]));
    expect(chain.filter((p) => p.apiKey).map((p) => p.name)).toEqual(["groq"]);
  });

  it("an empty AI_CHAIN (as .env.example and docker compose leave it) means the default", () => {
    expect(chainOf({ AI_CHAIN: "", GROQ_API_KEY: "g" }).map((p) => p.name)).toEqual(DEFAULT_CHAIN.split(",").map((e) => e.split(":")[0]));
  });

  it("reads AI_CHAIN, keeps colons in model names and drops unknown providers", () => {
    const chain = chainOf({ ...env, AI_CHAIN: "openrouter:meta/llama:free, nope:x, cloudflare:@cf/a/b", CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_API_TOKEN: "tok" });
    expect(chain.map((p) => [p.name, p.model])).toEqual([["openrouter", "meta/llama:free"], ["cloudflare", "@cf/a/b"]]);
    expect(chain[1]!.baseUrl).toContain("/accounts/acc/ai/v1");
    expect(chain[1]!.apiKey).toBe("tok");
  });

  it("local takes its address from AI_LOCAL_URL and needs no key", () => {
    expect(chainOf({ AI_CHAIN: "local:llama3.2", AI_LOCAL_URL: "http://localhost:11434/v1" })[0]).toMatchObject({ baseUrl: "http://localhost:11434/v1", apiKey: "local" });
    expect(chainOf({ AI_CHAIN: "local:llama3.2" })[0]!.apiKey).toBe("");
  });

  it("needs both Cloudflare variables", () => {
    expect(chainOf({ ...env, AI_CHAIN: "cloudflare:@cf/x", CLOUDFLARE_API_TOKEN: "tok" })[0]!.apiKey).toBe("");
  });
});
