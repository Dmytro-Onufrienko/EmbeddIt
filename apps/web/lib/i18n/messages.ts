/**
 * UI strings. `uk` is typed as `Messages`, so a key missing in a translation fails the type check.
 * Plain functions for strings with values; both dictionaries are small enough to ship to the browser.
 */
import type { Verdict } from "@embeddit/judge";
import type { Locale } from "./locales";

const en = {
  meta: { description: "Learn C, C++, Rust and embedded development in the browser" },
  nav: { main: "Main", playground: "Playground", language: "Language" },
  home: { tagline: "C, C++, Rust and embedded development in the browser.", tasks: "Tasks" },
  editor: { loading: "Loading the editor…" },
  runtime: {
    loading: "Loading the compiler…",
    loadingPercent: (percent: number) => `Loading the compiler… ${percent}%`,
    failed: (message: string) => `Something went wrong: ${message}`,
  },
  fault: {
    exitCode: (code: number | null) => `Exit code ${code}`,
    undefinedBehavior: (kind: string, line?: number) => `Undefined behavior: ${kind}${line ? ` (line ${line})` : ""}`,
    crash: (message: string) => `Crash: ${message}`,
    stopped: (type: string) => `Stopped: ${type}`,
  },
  verdicts: {
    AC: "Accepted",
    WA: "Wrong answer",
    CE: "Compilation error",
    RE: "Runtime error",
    MLE: "Memory limit exceeded",
    TLE: "Time limit exceeded",
  } satisfies Record<Verdict, string>,
  task: {
    submit: "Submit",
    run: "Run",
    reset: "Reset",
    readOnly: "read-only",
    runningExamples: "Running the examples…",
    judging: "Judging…",
    judgesBusy: "Every judge is busy, try again in a moment.",
    hints: "Hints",
    hint: (n: number, title: string) => `Hint ${n}: ${title}`,
    result: "Result",
    test: (n: number) => `Test ${n}`,
    hidden: " (hidden)",
    input: "Input",
    expected: "Expected",
    yourOutput: "Your output",
    generated: (n: number, verdict: string) => `On a generated input of size ${n}: ${verdict}`,
    time: "Time",
    memory: "Memory",
    between: (a: string, b: string) => `between ${a} and ${b}`,
    versus: { "-1": "better than expected", "0": "as expected", "1": "worse than expected" },
    solutionNote: "Solution note",
  },
  playground: {
    title: "Playground",
    language: "Language",
    stdin: "Input (stdin)",
    run: "Run",
    compiling: "Compiling…",
    running: "Running…",
    compileFailed: "Compilation failed.",
    compilerOutput: "Compiler output",
    output: "Output",
  },
};

export type Messages = typeof en;

const uk: Messages = {
  meta: { description: "Вивчай C, C++, Rust і embedded-розробку в браузері" },
  nav: { main: "Головне меню", playground: "Пісочниця", language: "Мова" },
  home: { tagline: "C, C++, Rust і embedded-розробка в браузері.", tasks: "Задачі" },
  editor: { loading: "Завантажую редактор…" },
  runtime: {
    loading: "Завантажую компілятор…",
    loadingPercent: (percent) => `Завантажую компілятор… ${percent}%`,
    failed: (message) => `Щось пішло не так: ${message}`,
  },
  fault: {
    exitCode: (code) => `Код виходу ${code}`,
    undefinedBehavior: (kind, line) => `Невизначена поведінка: ${kind}${line ? ` (рядок ${line})` : ""}`,
    crash: (message) => `Аварійне завершення: ${message}`,
    stopped: (type) => `Зупинено: ${type}`,
  },
  verdicts: {
    AC: "Зараховано",
    WA: "Неправильна відповідь",
    CE: "Помилка компіляції",
    RE: "Помилка виконання",
    MLE: "Перевищено ліміт памʼяті",
    TLE: "Перевищено ліміт часу",
  },
  task: {
    submit: "Надіслати",
    run: "Запустити",
    reset: "Скинути",
    readOnly: "лише читання",
    runningExamples: "Запускаю приклади…",
    judging: "Перевіряю…",
    judgesBusy: "Усі перевіряльники зайняті, спробуй ще раз за мить.",
    hints: "Підказки",
    hint: (n, title) => `Підказка ${n}: ${title}`,
    result: "Результат",
    test: (n) => `Тест ${n}`,
    hidden: " (прихований)",
    input: "Вхід",
    expected: "Очікувано",
    yourOutput: "Твій вивід",
    generated: (n, verdict) => `На згенерованому вході розміру ${n}: ${verdict}`,
    time: "Час",
    memory: "Памʼять",
    between: (a, b) => `між ${a} і ${b}`,
    versus: { "-1": "краще за очікуване", "0": "як очікувалось", "1": "гірше за очікуване" },
    solutionNote: "Пояснення рішення",
  },
  playground: {
    title: "Пісочниця",
    language: "Мова",
    stdin: "Вхід (stdin)",
    run: "Запустити",
    compiling: "Компілюю…",
    running: "Виконую…",
    compileFailed: "Не вдалося скомпілювати.",
    compilerOutput: "Вивід компілятора",
    output: "Вивід",
  },
};

export const MESSAGES: Record<Locale, Messages> = { en, uk };
