"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { judge, type JudgeResult, type JudgeTask, type TestResult, type Verdict } from "../../../judge/judge";
import type { PageTask } from "../../../content/page-task";
import { LANGUAGES } from "../../../runtime/languages";
import { pageRuntime } from "../../../runtime/page-runtime";
import type { Diagnostic } from "../../../runtime/types";
import { describeFault } from "../../describe-fault";

const CodeEditor = dynamic(() => import("../../../editor/CodeEditor"), { ssr: false, loading: () => <p>Loading the editor…</p> });

const VERDICTS: Record<Verdict, string> = {
  AC: "Accepted",
  WA: "Wrong answer",
  CE: "Compilation error",
  RE: "Runtime error",
  MLE: "Memory limit exceeded",
  TLE: "Time limit exceeded",
};

const VERSUS = { "-1": "better than expected", "0": "as expected", "1": "worse than expected" } as const;

type Status = { type: "idle" } | { type: "busy"; message: string } | { type: "done"; mode: "run" | "submit"; result: JudgeResult } | { type: "failed"; message: string };

/** Generated cases come with the page instead of being generated in the browser. */
function judgeTask({ complexity, ...rest }: PageTask["judge"]): JudgeTask {
  if (!complexity) return rest;
  const { cases, ...declared } = complexity;
  return { ...rest, complexity: { ...declared, generate: (n) => cases.find((c) => c.n === n)! } };
}

function TestRow({ test }: { test: TestResult }) {
  const failed = test.verdict !== "AC";
  return (
    <li data-testid="test">
      Test {test.index + 1}
      {test.hidden && " (hidden)"}: {VERDICTS[test.verdict]}
      {failed && test.hidden && (test.fault || test.exitCode) ? ` — ${describeFault(test)}` : ""}
      {failed && !test.hidden && (
        <dl>
          <dt>Input</dt>
          <dd>
            <pre>{test.input}</pre>
          </dd>
          <dt>Expected</dt>
          <dd>
            <pre>{test.expected}</pre>
          </dd>
          <dt>Your output</dt>
          <dd>
            <pre>{test.run.stdout}</pre>
          </dd>
          {(test.run.fault || test.run.exitCode) && <dd>{describeFault(test.run)}</dd>}
        </dl>
      )}
    </li>
  );
}

function Result({ task, mode, result }: { task: PageTask; mode: "run" | "submit"; result: JudgeResult }) {
  return (
    <section aria-label="Result">
      <h2 data-testid="verdict">{VERDICTS[result.verdict]}</h2>
      {result.verdict === "CE" && <pre tabIndex={0}>{result.compile.log}</pre>}
      {"tests" in result && (
        <ul>
          {result.tests.map((t) => (
            <TestRow key={t.index} test={t} />
          ))}
        </ul>
      )}
      {"failedSize" in result && result.failedSize && (
        <p>
          On a generated input of size {result.failedSize.n}: {VERDICTS[result.failedSize.verdict]}
        </p>
      )}
      {"complexity" in result && result.complexity && (
        <p data-testid="complexity">
          {(["time", "memory"] as const).map((axis) => {
            const measured = result.complexity![axis];
            const versus = result.complexity!.vsIdeal[axis];
            return (
              <span key={axis} style={{ display: "block" }}>
                {axis === "time" ? "Time" : "Memory"}: {measured.class ?? `between ${measured.nearest.join(" and ")}`}
                {versus !== null && `, ${VERSUS[versus]}`}
              </span>
            );
          })}
        </p>
      )}
      {mode === "submit" && result.verdict === "AC" && (
        <section aria-label="Solution note">
          <h3>Solution note</h3>
          <div dangerouslySetInnerHTML={{ __html: task.solutionNoteHtml }} />
        </section>
      )}
    </section>
  );
}

export default function TaskView({ task }: { task: PageTask }) {
  const language = LANGUAGES.find((l) => l.id === task.judge.language)!;
  const judged = useMemo(() => judgeTask(task.judge), [task]);
  const [code, setCode] = useState(task.starter);
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [status, setStatus] = useState<Status>({ type: "idle" });

  async function check(mode: "run" | "submit") {
    setStatus({ type: "busy", message: "Loading the compiler…" });
    try {
      const runtime = await pageRuntime();
      await runtime.load((loaded, total) => setStatus({ type: "busy", message: `Loading the compiler… ${Math.round((100 * loaded) / total)}%` }));
      setStatus({ type: "busy", message: mode === "run" ? "Running the examples…" : "Judging…" });
      const result = await judge(runtime, judged, [{ path: task.file, content: code }], mode);
      setDiagnostics(result.compile.diagnostics);
      setStatus({ type: "done", mode, result });
    } catch (error) {
      setStatus({ type: "failed", message: error instanceof Error ? error.message : String(error) });
    }
  }

  return (
    <main style={{ maxWidth: "60rem", margin: "0 auto", padding: "1rem" }}>
      <h1>{task.title}</h1>
      {/* The task's own Markdown, rendered at build time: repo content, not user input. */}
      <div dangerouslySetInnerHTML={{ __html: task.statementHtml }} />
      <section aria-label="Hints">
        {task.hints.map((hint, i) => (
          <details key={i}>
            <summary>
              Hint {i + 1}: {hint.title}
            </summary>
            <div dangerouslySetInnerHTML={{ __html: hint.html }} />
          </details>
        ))}
      </section>
      <div style={{ margin: "1rem 0", border: "1px solid #444" }}>
        <CodeEditor value={code} onChange={setCode} language={language.monacoLanguage} file={task.file} diagnostics={diagnostics} />
      </div>
      <p>
        <button type="button" onClick={() => check("run")} disabled={status.type === "busy"}>
          Run
        </button>{" "}
        <button type="button" onClick={() => check("submit")} disabled={status.type === "busy"}>
          Submit
        </button>{" "}
        <button type="button" onClick={() => setCode(task.starter)} disabled={status.type === "busy"}>
          Reset
        </button>{" "}
        <span role="status">{status.type === "busy" ? status.message : ""}</span>
      </p>
      {status.type === "failed" && <p role="alert">Something went wrong: {status.message}</p>}
      {status.type === "done" && <Result task={task} mode={status.mode} result={status.result} />}
    </main>
  );
}
