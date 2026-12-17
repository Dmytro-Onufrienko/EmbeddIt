import styles from "./code-editor.module.css";

/** One tab per file above the editor; read-only files are marked. */
export const FileTabs = ({ files, active, onSelect, readOnlyLabel }: { files: { path: string; readOnly: boolean }[]; active: string; onSelect: (path: string) => void; readOnlyLabel: string }) => {
  return (
    <div role="tablist" className={styles.tabs}>
      {files.map((f) => (
        <button key={f.path} type="button" role="tab" aria-selected={f.path === active} className={styles.tab} onClick={() => onSelect(f.path)}>
          {f.path}
          {f.readOnly && <span className={styles.readOnly}> · {readOnlyLabel}</span>}
        </button>
      ))}
    </div>
  );
};
