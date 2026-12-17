import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { ChatDrawer } from "../../../../features/chat/ChatDrawer";
import { LessonContent } from "../../../../features/lesson/LessonContent";
import { Quiz } from "../../../../features/lesson/Quiz";
import { progress } from "../../../../lib/api/progress";
import { serverGet } from "../../../../lib/api/server";
import type { LessonPage } from "../../../../lib/api/types";
import { localeParam } from "../../../../lib/i18n/server";

const load = cache(async (params: PageProps<"/[lang]/lessons/[...slug]">["params"]) => {
  const [{ lang, m }, { slug }] = await Promise.all([localeParam(params), params]);
  return { lang, m, lesson: await serverGet<LessonPage>(`/lessons/${slug.map(encodeURIComponent).join("/")}?lang=${lang}`) };
});

export const generateMetadata = async ({ params }: PageProps<"/[lang]/lessons/[...slug]">): Promise<Metadata> => {
  return { title: `${(await load(params)).lesson.title} · EmbeddIt` };
};

const Lesson = async ({ params }: PageProps<"/[lang]/lessons/[...slug]">) => {
  const [{ lang, m, lesson }, done] = await Promise.all([load(params), progress()]);
  return (
    <article>
      <p className="muted">
        <Link href={`/${lang}`}>EmbeddIt</Link> › {lesson.module}
        {done.lessons.has(lesson.slug) && <span className="solved"> ✓ {m.course.done}</span>}
      </p>
      <h1>{lesson.title}</h1>
      <p className="muted">{lesson.summary}</p>
      <LessonContent markdown={lesson.content} />
      {lesson.quiz.length > 0 && <Quiz lesson={lesson.slug} questions={lesson.quiz} />}
      {lesson.tasks.length > 0 && (
        <section aria-label={m.lesson.practice}>
          <h2>{m.lesson.practice}</h2>
          <ol>
            {lesson.tasks.map((t) => (
              <li key={t.slug}>
                <Link href={`/${lang}/tasks/${t.slug}`}>{t.title}</Link>
                {done.tasks.has(t.slug) && <span className="solved"> ✓ {m.home.solved}</span>}
              </li>
            ))}
          </ol>
        </section>
      )}
      <ChatDrawer page={{ kind: "lesson", slug: lesson.slug }} />
    </article>
  );
};
export default Lesson;
