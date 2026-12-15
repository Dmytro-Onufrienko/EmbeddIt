import Link from "next/link";
import { serverGet } from "../../lib/api/server";
import type { Me, TaskSummary } from "../../lib/api/types";
import { localeParam } from "../../lib/i18n/server";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang, m } = await localeParam(params);
  const [tasks, me] = await Promise.all([serverGet<TaskSummary[]>(`/tasks?lang=${lang}`), serverGet<Me>("/auth/me")]);
  const solved = new Set(me.user ? await serverGet<string[]>("/submissions/solved") : []);
  return (
    <>
      <h1>EmbeddIt</h1>
      <p className="muted">{m.home.tagline}</p>
      <h2>{m.home.tasks}</h2>
      <ul>
        {tasks.map(({ slug, title }) => (
          <li key={slug}>
            <Link href={`/${lang}/tasks/${slug}`}>{title}</Link>
            {solved.has(slug) && <span className="solved"> ✓ {m.home.solved}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
