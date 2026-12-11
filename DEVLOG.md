# Devlog

Once a week, ~5 sentences. Format:

```
## Week N (dd.mm–dd.mm.yyyy)
**Done:** …
**Next:** …
**Risks:** risk → impact → what I propose
**Win of the week:** …
```

## Init (07.12.2026)
**Done:** Analyzed the PDP and the CLearn prototype (lint and types clean, 614 tests passing) and agreed on a two-week plan. Bootstrapped EmbeddIt: Next.js web, NestJS API with a DB health check, PostgreSQL in Docker Compose, CI (lint, types, tests, build, Docker), PR and issue templates, branch protection on `main`.
**Next:** Audit the prototype (app, board simulator, Linux runtime, lessons) on 08–09.12, write ADRs on 10.12, start porting the C/C++ runtime on 11.12.
**Risks:** ~45 hours for audit, porting and accounts is tight → the reference lesson may slip → one main result per day; the reference lesson is cut first.
**Win of the week:** first green CI run on a protected `main`.

## Week 1 (07.12–11.12.2026)
**Done:** Audited the prototype. Wrote ADRs 001–004 and a self-check list. Ported the C/C++ runtime: clang to wasm, limits, diagnostics, workers. Added a playground with Monaco and Playwright e2e in CI. Runner, workers and playground are in review (#26–#28).
**Next:** Task format and the judge: tests, verdicts, first task end to end.
**Risks:** Stacked PRs wait on review → the judge starts on an unmerged base → merge #26–#28 first, then branch from `main`.
**Win of the week:** C code compiles and runs in the browser, and e2e catches a missing editor file, the bug that broke the prototype.
