import type { ComplexityResult, JudgeResult } from "@embeddit/judge";
import { Markdown } from "../../components/Markdown";
import styles from "./task.module.css";
import { TestResultItem } from "./TestResultItem";
import { VERDICTS } from "./verdicts";

const VERSUS = { "-1": "better than expected", "0": "as expected", "1": "worse than expected" } as const;

function Complexity({ complexity }: { complexity: ComplexityResult }) {
  return (
    <p data-testid="complexity">
      {(["time", "memory"] as const).map((axis) => {
        const measured = complexity[axis];
        const versus = complexity.vsIdeal[axis];
        return (
          <span key={axis} className={styles.line}>
            {axis === "time" ? "Time" : "Memory"}: {measured.class ?? `between ${measured.nearest.join(" and ")}`}
            {versus !== null && `, ${VERSUS[versus]}`}
          </span>
        );
      })}
    </p>
  );
}

/** The judge's answer: verdict, compiler log or per-test results, complexity, and the solution note after an accepted submit. */
export function ResultPanel({ result, submitted, solutionNoteHtml }: { result: JudgeResult; submitted: boolean; solutionNoteHtml: string }) {
  return (
    <section aria-label="Result" className={styles.result}>
      <h2 data-testid="verdict" className={result.verdict === "AC" ? styles.accepted : styles.rejected}>
        {VERDICTS[result.verdict]}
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
          {result.failedSize && (
            <p>
              On a generated input of size {result.failedSize.n}: {VERDICTS[result.failedSize.verdict]}
            </p>
          )}
          {result.complexity && <Complexity complexity={result.complexity} />}
        </>
      )}
      {submitted && result.verdict === "AC" && (
        <section aria-label="Solution note">
          <h3>Solution note</h3>
          <Markdown html={solutionNoteHtml} />
        </section>
      )}
    </section>
  );
}
