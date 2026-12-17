"use client";

import type { ComplexityResult, PublicJudgeResult } from "@embeddit/judge";
import { Markdown } from "../../components/Markdown";
import { useMessages } from "../../lib/i18n/client";
import styles from "./task.module.css";
import { TestResultItem } from "./TestResultItem";

const Complexity = ({ complexity }: { complexity: ComplexityResult }) => {
  const m = useMessages().task;
  return (
    <p data-testid="complexity">
      {(["time", "memory"] as const).map((axis) => {
        const measured = complexity[axis];
        const versus = complexity.vsIdeal[axis];
        return (
          <span key={axis} className={styles.line}>
            {m[axis]}: {measured.class ?? m.between(...measured.nearest)}
            {versus !== null && `, ${m.versus[versus]}`}
          </span>
        );
      })}
    </p>
  );
};

/** The judge's answer: verdict, compiler log or per-test results, complexity, and the solution note after an accepted submit. */
export const ResultPanel = ({ result, submitted, solutionNoteHtml }: { result: PublicJudgeResult; submitted: boolean; solutionNoteHtml: string }) => {
  const m = useMessages();
  return (
    <section aria-label={m.task.result} className={styles.result}>
      <h2 data-testid="verdict" className={result.verdict === "AC" ? styles.accepted : styles.rejected}>
        {m.verdicts[result.verdict]}
      </h2>
      {result.verdict === "CE" ? (
        <pre tabIndex={0}>{result.compile.log}</pre>
      ) : (
        <>
          <ul className={styles.tests}>
            {result.tests.map((t) => (
              <TestResultItem key={t.index} test={t} />
            ))}
          </ul>
          {result.failedSize && <p>{m.task.generated(result.failedSize.n, m.verdicts[result.failedSize.verdict])}</p>}
          {result.complexity && <Complexity complexity={result.complexity} />}
        </>
      )}
      {submitted && result.verdict === "AC" && (
        <section aria-label={m.task.solutionNote}>
          <h3>{m.task.solutionNote}</h3>
          <Markdown html={solutionNoteHtml} />
        </section>
      )}
    </section>
  );
};
