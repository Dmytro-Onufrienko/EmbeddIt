import { loadTask, taskDir, taskSlugs } from "@embeddit/content";
import Link from "next/link";

export default async function Home() {
  const tasks = await Promise.all(taskSlugs().map(async (slug) => ({ slug: slug.join("/"), task: await loadTask(taskDir(slug)) })));
  return (
    <>
      <h1>EmbeddIt</h1>
      <p className="muted">C, C++, Rust and embedded development in the browser.</p>
      <h2>Tasks</h2>
      <ul>
        {tasks.map(({ slug, task }) => (
          <li key={slug}>
            <Link href={`/tasks/${slug}`}>{task.statement.en.title}</Link>
          </li>
        ))}
      </ul>
    </>
  );
}
