"use client";

import { marked } from "marked";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { checkQuiz } from "../../lib/api/client";
import type { QuizQuestion, QuizResult } from "../../lib/api/types";
import { useLocale, useMessages } from "../../lib/i18n/client";

/** Inline Markdown (`code`) from the repo's own quiz: trusted content. */
const Inline = ({ text }: { text: string }) => <span dangerouslySetInnerHTML={{ __html: marked.parseInline(text, { async: false }) }} />;

/** "Check yourself": the server checks the answers and, for a signed-in learner, marks the lesson done. */
export const Quiz = ({ lesson, questions }: { lesson: string; questions: QuizQuestion[] }) => {
  const m = useMessages().lesson;
  const locale = useLocale();
  const router = useRouter();
  const [answers, setAnswers] = useState<number[][]>(() => questions.map(() => []));
  const [result, setResult] = useState<QuizResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const choose = (q: number, option: number, multiple: boolean) => {
    setResult(null);
    setAnswers((all) => all.map((a, i) => (i !== q ? a : multiple ? (a.includes(option) ? a.filter((x) => x !== option) : [...a, option]) : [option])));
  };

  const check = async () => {
    setError(null);
    try {
      const checked = await checkQuiz(lesson, answers, locale);
      setResult(checked);
      if (checked.saved) router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <section aria-label={m.quiz} className="quiz">
      <h2>{m.quiz}</h2>
      {questions.map((q, i) => (
        <fieldset key={i} data-testid="question">
          <legend>
            {i + 1}. <Inline text={q.question} />
          </legend>
          {q.code && <pre>{q.code}</pre>}
          {q.options.map((option, j) => (
            <label key={j} className="option">
              <input type={q.kind === "single" ? "radio" : "checkbox"} name={`q${i}`} checked={answers[i]!.includes(j)} onChange={() => choose(i, j, q.kind === "multiple")} /> <Inline text={option} />
            </label>
          ))}
          {result && (
            <p className={result.results[i]!.correct ? "ok" : "bad"} data-testid="feedback">
              {result.results[i]!.correct ? m.correct : m.wrong} <Inline text={result.results[i]!.explain} />
            </p>
          )}
        </fieldset>
      ))}
      <p className="actions">
        <button type="button" className="primary" onClick={check} disabled={answers.some((a) => a.length === 0)}>
          {m.check}
        </button>
      </p>
      {error && <p role="alert">{error}</p>}
      {result && (
        <p role="status" data-testid="quiz-result">
          {result.passed ? `${m.passed} ${result.saved ? m.saved : m.signInToSave}` : m.retry}
        </p>
      )}
    </section>
  );
};
