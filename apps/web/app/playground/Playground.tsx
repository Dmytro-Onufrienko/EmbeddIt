"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { LANGUAGES } from "../../runtime/languages.ts";
import { pageRuntime } from "../../runtime/page-runtime.ts";
import { DEFAULT_LIMITS, type Diagnostic, type RunResult } from "../../runtime/types.ts";

const CodeEditor = dynamic(() => import("../../editor/CodeEditor.tsx"), { ssr: false, loading: () => <p>Loading the editor…</p> });

const STARTER: Record<string, string> = {
  c: '#include <stdio.h>\n\nint main(void) {\n    printf("Hello, EmbeddIt!\\n");\n    return 0;\n}\n',
  cpp: '#include <iostream>\n\nint main() {\n    std::cout << "Hello, EmbeddIt!\\n";\n    return 0;\n}\n',
};

type Status = { type: "idle" } | { type: "busy"; message: string } | { type: "done"; result: RunResult } | { type: "compile-error" } | { type: "failed"; message: string };

function describeFault(result: RunResult): string {
  const { fault } = result;
  if (!fault) return `Exit code ${result.exitCode}`;
  if (fault.type === "undefined-behavior") return `Undefined behavior: ${fault.ub.kind}${fault.ub.line ? ` (line ${fault.ub.line})` : ""}`;
  if (fault.type === "crash") return `Crash: ${fault.message}`;
  return `Stopped: ${fault.type}`;
}

export default function Playground() {
  const [languageId, setLanguageId] = useState("c");
  const language = LANGUAGES.find((l) => l.id === languageId)!;
  const file = `main${language.fileExtensions[0]}`;
  const [code, setCode] = useState(STARTER.c!);
  const [stdin, setStdin] = useState("");
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [log, setLog] = useState("");
  const [status, setStatus] = useState<Status>({ type: "idle" });

  async function run() {
    setStatus({ type: "busy", message: "Loading the compiler…" });
    try {
      const runtime = await pageRuntime();
      await runtime.load((loaded, total) => setStatus({ type: "busy", message: `Loading the compiler… ${Math.round((100 * loaded) / total)}%` }));
      setStatus({ type: "busy", message: "Compiling…" });
      const compiled = await runtime.compile({ files: [{ path: file, content: code }], language: language.id, std: language.defaultStandard, optimization: "O1" });
      setDiagnostics(compiled.diagnostics);
      setLog(compiled.log);
      if (!compiled.ok) return setStatus({ type: "compile-error" });
      setStatus({ type: "busy", message: "Running…" });
      const result = await runtime.run(compiled.artifact, { stdin, limits: DEFAULT_LIMITS });
      setStatus({ type: "done", result });
    } catch (error) {
      setStatus({ type: "failed", message: error instanceof Error ? error.message : String(error) });
    }
  }

  return (
    <main style={{ maxWidth: "60rem", margin: "0 auto", padding: "1rem" }}>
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
      <div style={{ margin: "1rem 0", border: "1px solid #444" }}>
        <CodeEditor value={code} onChange={setCode} language={language.monacoLanguage} file={file} diagnostics={diagnostics} />
      </div>
      <label>
        Input (stdin)
        <textarea value={stdin} onChange={(e) => setStdin(e.target.value)} rows={3} style={{ display: "block", width: "100%" }} />
      </label>
      <p>
        <button type="button" onClick={run} disabled={status.type === "busy"}>
          Run
        </button>{" "}
        <span role="status">{status.type === "busy" ? status.message : ""}</span>
      </p>
      {status.type === "compile-error" && <p>Compilation failed.</p>}
      {status.type === "failed" && <p role="alert">Something went wrong: {status.message}</p>}
      {log && (
        <section aria-label="Compiler output">
          <h2>Compiler output</h2>
          <pre tabIndex={0}>{log}</pre>
        </section>
      )}
      {status.type === "done" && (
        <section aria-label="Program output">
          <h2>Output</h2>
          <pre tabIndex={0} data-testid="stdout">{status.result.stdout}</pre>
          {status.result.stderr && <pre tabIndex={0}>{status.result.stderr}</pre>}
          <p data-testid="outcome">{describeFault(status.result)}</p>
        </section>
      )}
    </main>
  );
}
