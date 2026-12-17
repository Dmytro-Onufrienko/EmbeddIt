import Link from "next/link";
import { progress } from "../../lib/api/progress";
import { serverGet } from "../../lib/api/server";
import type { CourseOutline } from "../../lib/api/types";
import { localeParam } from "../../lib/i18n/server";

const Home = async ({ params }: PageProps<"/[lang]">) => {
  const { lang, m } = await localeParam(params);
  const [courses, done] = await Promise.all([serverGet<CourseOutline[]>(`/courses?lang=${lang}`), progress()]);
  const mark = (finished: boolean, label: string) => finished && <span className="solved"> ✓ {label}</span>;
  return (
    <>
      <h1>EmbeddIt</h1>
      <p className="muted">{m.home.tagline}</p>
      {courses.map((course) => (
        <section key={course.slug} aria-label={course.title}>
          <h2>{course.title}</h2>
          <p className="muted">{course.summary}</p>
          {course.levels.map((level) => (
            <section key={level.slug} aria-label={level.title}>
              <h3>{level.title}</h3>
              {level.sections.map((section) => (
                <section key={section.slug} aria-label={section.title}>
                  <h4>{section.title}</h4>
                  <ol className="outline">
                    {section.modules.map((module) => (
                      <li key={module.slug}>
                        <strong>{module.title}</strong>
                        <ul>
                          {module.lesson && (
                            <li>
                              {m.course.lesson}: <Link href={`/${lang}/lessons/${module.slug}`}>{module.lesson.title}</Link>
                              {mark(done.lessons.has(module.slug), m.course.done)}
                            </li>
                          )}
                          {module.tasks.map((t) => (
                            <li key={t.slug}>
                              <Link href={`/${lang}/tasks/${t.slug}`}>{t.title}</Link>
                              {mark(done.tasks.has(t.slug), m.home.solved)}
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </section>
          ))}
        </section>
      ))}
    </>
  );
};
export default Home;
