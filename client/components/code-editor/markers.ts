import type * as monacoTypes from "monaco-editor"; // types only: Monaco is loaded from /rt/monaco at run time
import type { Diagnostic } from "@embeddit/runtime";

type Monaco = typeof monacoTypes;
type Editor = monacoTypes.editor.IStandaloneCodeEditor;

/** clang counts columns in UTF-8 bytes; Monaco in UTF-16 code units (both 1-based). */
export const utf16Column = (line: string, byteColumn: number): number => {
  const encoder = new TextEncoder();
  let bytes = 0;
  let units = 0;
  for (const char of line) {
    if (bytes >= byteColumn - 1) break;
    bytes += encoder.encode(char).length;
    units += char.length;
  }
  return units + 1;
};

/** Shows compiler diagnostics of `file` as markers (squiggles) in the editor. */
export const showDiagnostics = (monaco: Monaco, editor: Editor, file: string, diagnostics: Diagnostic[]): void => {
  const model = editor.getModel();
  if (!model) return;
  const severity = { error: monaco.MarkerSeverity.Error, warning: monaco.MarkerSeverity.Warning, note: monaco.MarkerSeverity.Info };
  const markers = diagnostics
    .filter((d) => d.file === file && d.line !== undefined && d.line <= model.getLineCount())
    .map((d) => {
      const start = d.column ? utf16Column(model.getLineContent(d.line!), d.column) : 1;
      const word = model.getWordAtPosition({ lineNumber: d.line!, column: start });
      return {
        severity: severity[d.severity],
        message: d.flag ? `${d.message} [${d.flag}]` : d.message,
        startLineNumber: d.line!,
        endLineNumber: d.line!,
        startColumn: start,
        endColumn: word ? word.endColumn : start + 1,
      };
    });
  monaco.editor.setModelMarkers(model, "clang", markers);
};
