"use client";

import { judge, type PublicJudgeResult } from "@embeddit/judge";
import { LANGUAGES, type Diagnostic } from "@embeddit/runtime";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CodeEditor, FileTabs } from "../../components/code-editor";
import { Markdown } from "../../components/Markdown";
import { RunStatus } from "../../components/RunStatus";
import { ApiError, submit } from "../../lib/api/client";
import { ChatDrawer } from "../chat/ChatDrawer";
import { codeOf, setChatContext, verdictOf } from "../chat/context";
import { useLocale, useMessages } from "../../lib/i18n/client";
import { useRuntime } from "../../lib/use-runtime";
import { Attempts } from "./Attempts";
import { Hints } from "./Hints";
import type { PageTask } from "./page-task";
import { ResultPanel } from "./ResultPanel";

type Mode = "run" | "submit";

export const TaskView = ({ task }: { task: PageTask }) => {
  const m = useMessages().task;
  const locale = useLocale();
  const language = LANGUAGES.find((l) => l.id === task.run.language)!;
  const { busy, error, withRuntime, withBusy } = useRuntime();
  const starter = useMemo(() => Object.fromEntries(task.files.filter((f) => !f.readOnly).map((f) => [f.path, f.content])), [task]);
  const [code, setCode] = useState<Record<string, string>>(starter);
  const [active, setActive] = useState(task.files[0]!.path);
  const shown = task.files.find((f) => f.path === active)!;
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [submitted, setSubmitted] = useState(0);
  const [outcome, setOutcome] = useState<{ mode: Mode; result: PublicJudgeResult } | null>(null);

  // The tutor sees the code as it is now and the last result.
  useEffect(() => setChatContext({ code: codeOf(code), verdict: outcome ? verdictOf(outcome.result) : "" }), [code, outcome]);

  const check = async (mode: Mode) => {
    setOutcome(null);
    // Run: visible tests in the browser, instantly. Submit: every test on the server, which keeps the hidden ones.
    const result =
      mode === "run"
        ? await withRuntime((runtime, step) => {
            step(m.runningExamples);
            return judge(runtime, task.run, Object.entries(code).map(([path, content]) => ({ path, content })), "run");
          })
        : await withBusy(m.judging, () =>
            submit(task.slug, code).catch((e: unknown) => {
              if (e instanceof ApiError && e.status === 401) throw new Error(m.signInToSubmit);
              throw e instanceof ApiError && e.status === 503 ? new Error(m.judgesBusy) : e;
            }),
          );
    if (!result) return;
    setDiagnostics(result.compile.diagnostics);
    setOutcome({ mode, result });
    if (mode === "submit") setSubmitted((n) => n + 1);
  };

  return (
    <>
      {task.lesson && (
        <p className="muted">
          <Link href={`/${locale}/lessons/${task.lesson.slug}`}>← {task.lesson.title}</Link>
        </p>
      )}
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
      <Attempts task={task.slug} version={submitted} />
      <ChatDrawer page={{ kind: "task", slug: task.slug }} />
    </>
  );
};
