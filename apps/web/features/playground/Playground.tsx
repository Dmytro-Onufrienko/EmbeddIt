"use client";

import { DEFAULT_LIMITS, LANGUAGES, type Diagnostic, type RunResult } from "@embeddit/runtime";
import { useState } from "react";
import { CodeEditor } from "../../components/code-editor";
import { RunStatus } from "../../components/RunStatus";
import { describeFault } from "../../lib/describe-fault";
import { useRuntime } from "../../lib/use-runtime";

const STARTER: Record<string, string> = {
  c: '#include <stdio.h>\n\nint main(void) {\n    printf("Hello, EmbeddIt!\\n");\n    return 0;\n}\n',
  cpp: '#include <iostream>\n\nint main() {\n    std::cout << "Hello, EmbeddIt!\\n";\n    return 0;\n}\n',
};

type Outcome = { type: "ran"; result: RunResult } | { type: "compile-error" };

export function Playground() {
  const [languageId, setLanguageId] = useState("c");
  const language = LANGUAGES.find((l) => l.id === languageId)!;
  const file = `main${language.fileExtensions[0]}`;
  const { busy, error, withRuntime } = useRuntime();
  const [code, setCode] = useState(STARTER.c!);
  const [stdin, setStdin] = useState("");
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [log, setLog] = useState("");
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  async function run() {
    setOutcome(null);
    await withRuntime(async (runtime, step) => {
      step("Compiling…");
      const compiled = await runtime.compile({ files: [{ path: file, content: code }], language: language.id, std: language.defaultStandard, optimization: "O1" });
      setDiagnostics(compiled.diagnostics);
      setLog(compiled.log);
      if (!compiled.ok) return setOutcome({ type: "compile-error" });
      step("Running…");
      setOutcome({ type: "ran", result: await runtime.run(compiled.artifact, { stdin, limits: DEFAULT_LIMITS }) });
    });
  }

  return (
    <>
      <h1>Playground</h1>
      <label>
        Language{" "}
        <select
          value={languageId}
          onChange={(e) => {
            setLanguageId(e.target.value);
            setCode(STARTER[e.target.value] ?? "");
            setDiagnostics([]);
          }}
        >
          {LANGUAGES.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </label>
      <CodeEditor value={code} onChange={setCode} language={language.monacoLanguage} file={file} diagnostics={diagnostics} />
      <label>
        Input (stdin)
        <textarea value={stdin} onChange={(e) => setStdin(e.target.value)} rows={3} />
      </label>
      <p className="actions">
        <button type="button" className="primary" onClick={run} disabled={busy !== null}>
          Run
        </button>
      </p>
      <RunStatus busy={busy} error={error} />
      {outcome?.type === "compile-error" && <p>Compilation failed.</p>}
      {log && (
        <section aria-label="Compiler output">
          <h2>Compiler output</h2>
          <pre tabIndex={0}>{log}</pre>
        </section>
      )}
      {outcome?.type === "ran" && (
        <section aria-label="Program output">
          <h2>Output</h2>
          <pre tabIndex={0} data-testid="stdout">
            {outcome.result.stdout}
          </pre>
          {outcome.result.stderr && <pre tabIndex={0}>{outcome.result.stderr}</pre>}
          <p data-testid="outcome">{describeFault(outcome.result)}</p>
        </section>
      )}
    </>
  );
}
