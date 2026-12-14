import type { TestResult } from "@embeddit/judge";
import { describeFault, endedBadly } from "../../lib/describe-fault";
import styles from "./task.module.css";
import { VERDICTS } from "./verdicts";

/** One test: its verdict, and for a failed visible test the input, expected and actual output. */
export function TestResultItem({ test }: { test: TestResult }) {
  const failed = test.verdict !== "AC";
  return (
    <li data-testid="test" className={failed ? styles.failed : styles.passed}>
      Test {test.index + 1}
      {test.hidden && " (hidden)"}: {VERDICTS[test.verdict]}
      {failed && test.hidden && endedBadly(test) ? ` — ${describeFault(test)}` : ""}
      {failed && !test.hidden && (
        <dl className={styles.io}>
          <dt>Input</dt>
          <dd>
            <pre>{test.input}</pre>
          </dd>
          <dt>Expected</dt>
          <dd>
            <pre>{test.expected}</pre>
          </dd>
          <dt>Your output</dt>
          <dd>
            <pre>{test.run.stdout}</pre>
          </dd>
          {endedBadly(test.run) && <dd>{describeFault(test.run)}</dd>}
        </dl>
      )}
    </li>
  );
}
