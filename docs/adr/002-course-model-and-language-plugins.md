# ADR-002: Course model and language plugins

- Status: Accepted
- Date: 2026-12-08

## Context

EmbeddIt has separate language courses (C, C++, Rust) and separate embedded courses, and must accept new languages later (for example Zig) without touching the course UI or the judge.

The prototype had one course split into levels, and the runtime was picked per level (`wasm`, `emulator`, `linux`). Its runtime contract worked well: the UI and judge depended only on a `Runtime` interface (`load`, `compile`, `run`, `dispose`), never on a concrete toolchain. Language, however, was a closed union (`"c" | "cpp"`) spread through the code.

## Decision

### Content hierarchy

```
Course ─┬─ Level ─┬─ Section ─┬─ Module ─┬─ Lesson   (theory + "check yourself" questions)
        │         │           │          └─ Task     (code to write, judged by tests)
```

- **Course**: one subject with one primary language and target, e.g. `c`, `cpp`, `rust`, `embedded-stm32`. Courses are independent: progress, order and prerequisites live inside a course. A course may recommend another one (embedded recommends C) but never requires it.
- **Level → Section → Module**: ordering and grouping only. A section groups related modules within a level (data, memory).
- **Lesson** and **Task** are the units a learner completes. A task declares `language`, `target` and the allowed language standards.
- Content lives in the repository as files (Markdown + YAML), one folder per item, validated by schemas in CI. Locales are sibling files (`statement.en.md`, `statement.uk.md`).
- Hidden tests and reference solutions are content too, but they are served only by the API, never bundled into the web app.

### Language plugins

A language is added by registering a plugin. The UI and judge never branch on a language name.

```ts
interface LanguagePlugin {
  id: string;                  // "c", "cpp", "rust", "zig"
  standards: readonly string[];
  fileExtensions: readonly string[];
  editor: { monacoLanguage: string };
  targets: readonly TargetId[]; // which runtimes can build this language
}
```

- **Target** is where code runs: `wasm` (browser), `emulator` (a simulated board such as STM32), `linux` (a VM in the browser). Each target implements the prototype's `Runtime` contract.
- A **(language, target)** pair maps to one toolchain, e.g. `(c, wasm)` → clang wasm, `(c, emulator)` → clang for Cortex-M.
- Content schemas validate `language` and `target` against the registered plugins, so a new language needs a plugin and content, not schema edits elsewhere.

## Consequences

- Rust and Zig can be added as plugins with their own toolchains; until a toolchain exists, their courses can still ship theory-only lessons.
- Embedded courses reuse language plugins (C on `emulator`) instead of being a special case.
- Plugins start in `apps/web`; they move to a shared package only when the API needs them (for server-side judging).
- The plugin interface has one implementation (C/C++) for now. It stays this small on purpose and grows with the second language.

## Alternatives considered

- **One course with levels** (prototype): makes separate C, Rust and embedded tracks awkward and couples prerequisites across subjects.
- **Content in the database with an admin UI:** more work and no reviewable history; files in Git get review, CI validation and diffs for free.
- **Language as a closed union** (prototype): every new language touches the UI, judge and schemas.
