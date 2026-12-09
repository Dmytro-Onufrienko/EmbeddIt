# Self-check

Run through this before asking for review. It should take about five minutes. If an item doesn't apply, tick it and write "n/a" next to it in the PR.

## Before starting

- [ ] The issue has acceptance criteria, and I asked about anything unclear in the issue
- [ ] I know which ADR this touches, or wrote a new one if the change is a decision

## Before opening the PR

**Scope**
- [ ] Every acceptance criterion is met, or the PR says which ones are left and why
- [ ] The diff does one thing; unrelated fixes go to their own PR
- [ ] I read the whole diff as a reviewer: no debug output, commented-out code or TODO without an issue

**Correctness**
- [ ] Empty, invalid and edge inputs are handled, not only the happy path
- [ ] New logic has tests, and a test fails if I break that logic on purpose
- [ ] `pnpm lint`, `pnpm typecheck` and `pnpm test` pass locally

**Trust boundary** (lessons from the prototype audit)
- [ ] Nothing secret reaches the browser: hidden tests, reference solutions, keys, AI system prompts
- [ ] The API does not trust what the client sends: ids are checked, text from the user stays user input
- [ ] New env vars are validated at startup and listed in `.env.example`

**User view**
- [ ] I went through the scenario by hand, as a learner would, and on a narrow screen if it's UI
- [ ] Assets or dependencies changed? The e2e test still opens a task and submits it

**PR description**
- [ ] What was done, how I tested it, and what is left or uncertain
