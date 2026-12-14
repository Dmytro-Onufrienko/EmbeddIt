import { Markdown } from "../../components/Markdown";

/** Hints, each collapsed until the learner opens it. */
export function Hints({ hints }: { hints: { title: string; html: string }[] }) {
  return (
    <section aria-label="Hints">
      {hints.map((hint, i) => (
        <details key={i}>
          <summary>
            Hint {i + 1}: {hint.title}
          </summary>
          <Markdown html={hint.html} />
        </details>
      ))}
    </section>
  );
}
