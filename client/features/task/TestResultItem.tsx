"use client";

import type { TestResult } from "@embeddit/judge";
import { describeFault, endedBadly } from "../../lib/describe-fault";
import { useMessages } from "../../lib/i18n/client";
import styles from "./task.module.css";

/** One test: its verdict, and for a failed visible test the input, expected and actual output. */
export const TestResultItem = ({ test }: { test: TestResult }) => {
  const m = useMessages();
  const failed = test.verdict !== "AC";
  return (
    <li data-testid="test" className={failed ? styles.failed : styles.passed}>
      {m.task.test(test.index + 1)}
      {test.hidden && m.task.hidden}: {m.verdicts[test.verdict]}
      {failed && test.hidden && endedBadly(test) ? ` — ${describeFault(test, m.fault)}` : ""}
      {failed && !test.hidden && (
        <dl className={styles.io}>
          <dt>{m.task.input}</dt>
          <dd>
            <pre>{test.input}</pre>
          </dd>
          <dt>{m.task.expected}</dt>
          <dd>
            <pre>{test.expected}</pre>
          </dd>
          <dt>{m.task.yourOutput}</dt>
          <dd>
            <pre>{test.run.stdout}</pre>
          </dd>
          {endedBadly(test.run) && <dd>{describeFault(test.run, m.fault)}</dd>}
        </dl>
      )}
    </li>
  );
};
