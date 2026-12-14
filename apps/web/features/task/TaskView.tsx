"use client";

import { judge, type JudgeResult } from "@embeddit/judge";
import { LANGUAGES, type Diagnostic } from "@embeddit/runtime";
import { useMemo, useState } from "react";
import { CodeEditor, FileTabs } from "../../components/code-editor";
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
  const starter = useMemo(() => Object.fromEntries(task.files.filter((f) => !f.readOnly).map((f) => [f.path, f.content])), [task]);
  const [code, setCode] = useState<Record<string, string>>(starter);
  const [active, setActive] = useState(task.files[0]!.path);
  const shown = task.files.find((f) => f.path === active)!;
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [outcome, setOutcome] = useState<{ mode: Mode; result: JudgeResult } | null>(null);

  async function check(mode: Mode) {
    setOutcome(null);
    const result = await withRuntime((runtime, step) => {
      step(mode === "run" ? m.runningExamples : m.judging);
      return judge(runtime, judgeTask, Object.entries(code).map(([path, content]) => ({ path, content })), mode);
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
      {task.files.length > 1 && <FileTabs files={task.files} active={active} onSelect={setActive} readOnlyLabel={m.readOnly} />}
      <CodeEditor
        value={shown.readOnly ? shown.content : code[active]!}
        onChange={(value) => !shown.readOnly && setCode((files) => ({ ...files, [active]: value }))}
        language={language.monacoLanguage}
        file={active}
        diagnostics={diagnostics}
        readOnly={shown.readOnly}
      />
      <p className="actions">
        <button type="button" className="primary" onClick={() => check("submit")} disabled={busy !== null}>
          {m.submit}
        </button>
        <button type="button" onClick={() => check("run")} disabled={busy !== null}>
          {m.run}
        </button>
        <button type="button" onClick={() => setCode(starter)} disabled={busy !== null}>
          {m.reset}
        </button>
      </p>
      <RunStatus busy={busy} error={error} />
      {outcome && <ResultPanel result={outcome.result} submitted={outcome.mode === "submit"} solutionNoteHtml={task.solutionNoteHtml} />}
    </>
  );
}
