import { loadTask, taskDir, taskSlugs } from "@embeddit/content";
import Link from "next/link";
import { localeParam } from "../../lib/i18n/server";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang, m } = await localeParam(params);
  const tasks = await Promise.all(taskSlugs().map(async (slug) => ({ slug: slug.join("/"), task: await loadTask(taskDir(slug)) })));
  return (
    <>
      <h1>EmbeddIt</h1>
      <p className="muted">{m.home.tagline}</p>
      <h2>{m.home.tasks}</h2>
      <ul>
        {tasks.map(({ slug, task }) => (
          <li key={slug}>
            <Link href={`/${lang}/tasks/${slug}`}>{task.statement[lang].title}</Link>
          </li>
        ))}
      </ul>
    </>
  );
}
