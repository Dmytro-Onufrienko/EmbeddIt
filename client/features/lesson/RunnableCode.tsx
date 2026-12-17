"use client";

import { DEFAULT_LIMITS, LANGUAGES, type Diagnostic, type RunResult } from "@embeddit/runtime";
import { useState } from "react";
import { CodeEditor } from "../../components/code-editor";
import { RunStatus } from "../../components/RunStatus";
import { describeFault, endedBadly } from "../../lib/describe-fault";
import { useMessages } from "../../lib/i18n/client";
import { useRuntime } from "../../lib/use-runtime";

/** A lesson's example: editable, compiled and run in the browser, next to the output the lesson expects. */
export const RunnableCode = ({ code: initial, language: languageId, file, expected }: { code: string; language: string; file: string; expected?: string }) => {
  const m = useMessages();
  const l = m.lesson;
  const language = LANGUAGES.find((x) => x.id === languageId) ?? LANGUAGES[0]!;
  const { busy, error, withRuntime } = useRuntime();
  const [code, setCode] = useState(initial);
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [outcome, setOutcome] = useState<{ result: RunResult } | { log: string } | null>(null);
  const lines = code.split("\n").length;

  const run = async () => {
    setOutcome(null);
    await withRuntime(async (runtime, step) => {
      step(m.playground.compiling);
      const compiled = await runtime.compile({ files: [{ path: file, content: code }], language: language.id, std: language.defaultStandard, optimization: "O1" });
      setDiagnostics(compiled.diagnostics);
      if (!compiled.ok) return setOutcome({ log: compiled.log });
      step(m.playground.running);
      setOutcome({ result: await runtime.run(compiled.artifact, { stdin: "", limits: DEFAULT_LIMITS }) });
    });
  };

  return (
    <figure className="example" data-testid="example">
      <CodeEditor value={code} onChange={setCode} language={language.monacoLanguage} file={file} diagnostics={diagnostics} height={`${Math.min(lines, 30) * 20 + 16}px`} />
      <p className="actions">
        <button type="button" className="primary" onClick={run} disabled={busy !== null}>
          {l.run}
        </button>
      </p>
      <RunStatus busy={busy} error={error} />
      {outcome && "log" in outcome && (
        <>
          <p>{l.compileFailed}</p>
          <pre tabIndex={0}>{outcome.log}</pre>
        </>
      )}
      {outcome && "result" in outcome && (
        <>
          <p className="muted">{l.output}</p>
          <pre tabIndex={0} data-testid="example-output">
            {outcome.result.stdout}
            {outcome.result.stderr}
          </pre>
          {endedBadly(outcome.result) && <p>{describeFault(outcome.result, m.fault)}</p>}
        </>
      )}
      {expected !== undefined && !outcome && (
        <>
          <p className="muted">{l.expectedOutput}</p>
          <pre tabIndex={0}>{expected}</pre>
        </>
      )}
    </figure>
  );
};
