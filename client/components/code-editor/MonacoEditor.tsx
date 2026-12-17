"use client";

/**
 * Monaco served from /rt/monaco/<version>/ (copied whole from the pinned package; no CDN).
 * Loaded lazily through ./index.tsx: Monaco itself (several MB) is fetched only when an editor is shown.
 */
import Editor, { loader, type Monaco } from "@monaco-editor/react";
import type * as monacoTypes from "monaco-editor";
import { useEffect, useRef } from "react";
import { runtimeAssetUrl, type Diagnostic } from "@embeddit/runtime";
import { showDiagnostics } from "./markers.ts";

loader.config({ paths: { vs: `${runtimeAssetUrl("monaco")}vs` } });

export type CodeEditorProps = {
  value: string;
  onChange: (value: string) => void;
  /** Monaco language id from the language plugin. */
  language: string;
  /** The file name the compiler sees; its diagnostics become markers. */
  file: string;
  diagnostics: Diagnostic[];
  readOnly?: boolean;
  /** CSS height; 24rem by default. */
  height?: string;
};

const MonacoEditor = ({ value, onChange, language, file, diagnostics, readOnly = false, height = "24rem" }: CodeEditorProps) => {
  const mounted = useRef<{ monaco: Monaco; editor: monacoTypes.editor.IStandaloneCodeEditor } | null>(null);
  useEffect(() => {
    if (mounted.current) showDiagnostics(mounted.current.monaco, mounted.current.editor, file, diagnostics);
  }, [diagnostics, file]); // runs after Editor has switched to the model of `file` (child effects run first)
  return (
    <Editor
      height={height}
      path={file}
      language={language}
      value={value}
      theme="vs-dark"
      onMount={(editor, monaco) => {
        mounted.current = { monaco, editor };
        showDiagnostics(monaco, editor, file, diagnostics);
      }}
      onChange={(v) => onChange(v ?? "")}
      options={{ minimap: { enabled: false }, fontSize: 15, scrollBeyondLastLine: false, tabSize: 4, ariaLabel: "Code editor", readOnly }}
    />
  );
};
export default MonacoEditor;
