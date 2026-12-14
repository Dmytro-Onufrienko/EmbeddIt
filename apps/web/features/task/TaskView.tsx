"use client";

import { judge, type JudgeResult } from "@embeddit/judge";
import { LANGUAGES, type Diagnostic } from "@embeddit/runtime";
import { useMemo, useState } from "react";
import { CodeEditor } from "../../components/code-editor";
import { Markdown } from "../../components/Markdown";
import { RunStatus } from "../../components/RunStatus";
import { useMessages } from "../../lib/i18n/client";
import { useRuntime } from "../../lib/use-runtime";
import { Hints } from "./Hints";
import type { PageTask } from "./page-task";
import { ResultPanel } from "./ResultPanel";
import { clientJudgeTask } from "./client-judge-task";

type Mode = "run" | "submit";

export function TaskView({ task }: { task: PageTask }) {
  const m = useMessages().task;
  const language = LANGUAGES.find((l) => l.id === task.judge.language)!;
  const judgeTask = useMemo(() => clientJudgeTask(task.judge), [task]);
  const { busy, error, withRuntime } = useRuntime();
  const [code, setCode] = useState(task.starter);
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [outcome, setOutcome] = useState<{ mode: Mode; result: JudgeResult } | null>(null);

  async function check(mode: Mode) {
    setOutcome(null);
    const result = await withRuntime((runtime, step) => {
      step(mode === "run" ? m.runningExamples : m.judging);
      return judge(runtime, judgeTask, [{ path: task.file, content: code }], mode);
    });
    if (!result) return;
    setDiagnostics(result.compile.diagnostics);
    setOutcome({ mode, result });
  }

  return (
    <>
      <h1>{task.title}</h1>
      <Markdown html={task.statementHtml} />
      <Hints hints={task.hints} />
      <CodeEditor value={code} onChange={setCode} language={language.monacoLanguage} file={task.file} diagnostics={diagnostics} />
      <p className="actions">
        <button type="button" className="primary" onClick={() => check("submit")} disabled={busy !== null}>
          {m.submit}
        </button>
        <button type="button" onClick={() => check("run")} disabled={busy !== null}>
          {m.run}
        </button>
        <button type="button" onClick={() => setCode(task.starter)} disabled={busy !== null}>
          {m.reset}
        </button>
      </p>
      <RunStatus busy={busy} error={error} />
      {outcome && <ResultPanel result={outcome.result} submitted={outcome.mode === "submit"} solutionNoteHtml={task.solutionNoteHtml} />}
    </>
  );
}
