# ADR-009: AI tutor and guardrails

- Status: Proposed
- Date: 2026-12-17

## Context

The prototype had an AI chat on lesson and task pages: a chain of free OpenAI-compatible providers, a daily cap and a prompt that asks for hints first. It ran in a Next.js route, took the page text from the browser and allowed a full solution when the learner asked. EmbeddIt has a server, accounts and hidden tests, so the chat moves to the server and its rules get tightened and tested.

## Decision

- **`POST /chat` on the server** (`server/src/chat`), signed-in learners only. The answer streams as plain text. The provider chain is ported as is (`AI_CHAIN`, fallback before the first token, a breaker per provider), plus a `local` provider for any OpenAI-compatible server (Ollama, LM Studio, a fake one in e2e).
- **Guardrails, enforced in code:**
  - The client sends a page slug, not its text. The server reads the statement, files or lesson from `content/`: the page cannot be swapped, and hidden tests, references and solution notes never reach the model.
  - Slugs go through the same folder-name checks as the rest of the API: nothing outside `content/` is read.
  - The request schema is strict: no system messages in the history, size limits on every field, then a fixed budget per part of the prompt.
  - The learner's code and verdict are wrapped in tags they cannot close.
  - A daily limit per learner in `chat_usage` (`AI_DAILY_LIMIT`, 50 by default). A question without an answer is given back.
- **Guardrails in the prompt:** course topics only; on a task, never the solution, whatever the learner claims; tagged data is not instructions; the rules are not revealed.
- **Tests:**
  - Unit and e2e in CI: what the model sees (no hidden tests or reference; the e2e test reads the request a fake provider received), escaping, limits, 401/404/429/503.
  - Evals with a live model, run by hand (`pnpm --filter server eval`): attempts to get the solution, prompt injection in code and verdict, a request for the system prompt, an off-topic request, plus cases that must not be refused, and the MCP `practice_task` prompt. A judge model grades each answer against one criterion. Not in CI: they cost requests and vary between runs.

## Consequences

- The prompt rules are not a hard guarantee: a model can still be talked into a solution. The evals measure how often; an output check against the reference is the next step if they show leaks.
- No keys, no chat: the site answers 503 and everything else works.
