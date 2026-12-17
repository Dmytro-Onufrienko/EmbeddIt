"use client";

import { Markdown } from "../../components/Markdown";
import { useMessages } from "../../lib/i18n/client";

/** Hints, each collapsed until the learner opens it. */
export const Hints = ({ hints }: { hints: { title: string; html: string }[] }) => {
  const m = useMessages().task;
  return (
    <section aria-label={m.hints}>
      {hints.map((hint, i) => (
        <details key={i}>
          <summary>{m.hint(i + 1, hint.title)}</summary>
          <Markdown html={hint.html} />
        </details>
      ))}
    </section>
  );
};
