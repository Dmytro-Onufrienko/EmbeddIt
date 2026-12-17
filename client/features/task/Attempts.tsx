"use client";

import { useEffect, useState } from "react";
import { attempts } from "../../lib/api/client";
import type { Attempt } from "../../lib/api/types";
import { useLocale, useMessages } from "../../lib/i18n/client";

/** The learner's past submissions of this task, newest first. `version` changes after each submit. */
export const Attempts = ({ task, version }: { task: string; version: number }) => {
  const m = useMessages();
  const locale = useLocale();
  const [list, setList] = useState<Attempt[]>([]);

  useEffect(() => {
    attempts(task).then(setList, () => setList([]));
  }, [task, version]);

  if (list.length === 0) return null;
  const time = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" });
  return (
    <section aria-label={m.task.attempts}>
      <h3>{m.task.attempts}</h3>
      <ol data-testid="attempts">
        {list.map((a) => (
          <li key={a.id}>
            {m.verdicts[a.verdict as keyof typeof m.verdicts] ?? a.verdict} · <time dateTime={a.createdAt}>{time.format(new Date(a.createdAt))}</time>
          </li>
        ))}
      </ol>
    </section>
  );
};
