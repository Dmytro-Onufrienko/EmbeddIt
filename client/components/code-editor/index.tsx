"use client";

import dynamic from "next/dynamic";
import { useMessages } from "../../lib/i18n/client";
import styles from "./code-editor.module.css";
import type { CodeEditorProps } from "./MonacoEditor";

export { FileTabs } from "./FileTabs";

const Loading = () => {
  return <p>{useMessages().editor.loading}</p>;
};

const MonacoEditor = dynamic(() => import("./MonacoEditor"), { ssr: false, loading: Loading });

/** The code editor: Monaco, loaded on first show, with the compiler's diagnostics as markers. */
export const CodeEditor = (props: CodeEditorProps) => {
  return (
    <div className={styles.frame}>
      <MonacoEditor {...props} />
    </div>
  );
};
