import Link from "next/link";
import { taskDir, taskSlugs } from "../content/catalog";
import { loadTask, type Task } from "../content/task";

export default async function Home() {
  const tasks: [string, Task][] = await Promise.all(taskSlugs().map(async (slug) => [slug.join("/"), await loadTask(taskDir(slug))] as [string, Task]));
  return (
    <main>
      <h1>EmbeddIt</h1>
      <p>C, C++, Rust and embedded development in the browser.</p>
      <h2>Tasks</h2>
      <ul>
        {tasks.map(([slug, task]) => (
          <li key={slug}>
            <Link href={`/tasks/${slug}`}>{task.statement.en.title}</Link>
          </li>
        ))}
      </ul>
      <p>
        <Link href="/playground">Open the playground</Link>
      </p>
    </main>
  );
}
