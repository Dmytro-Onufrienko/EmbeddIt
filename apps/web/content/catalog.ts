/** Where tasks live: content/courses/<course>/<level>/<module>/tasks/<task>, addressed by the slug [course, level, module, task]. */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** Relative to apps/web, where Next, Vitest and Playwright run. */
export const COURSES = join(process.cwd(), "..", "..", "content", "courses");

const sub = (dir: string) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : []);

export function taskSlugs(): string[][] {
  return sub(COURSES).flatMap((c) => sub(join(COURSES, c)).flatMap((l) => sub(join(COURSES, c, l)).flatMap((m) => sub(join(COURSES, c, l, m, "tasks")).map((t) => [c, l, m, t]))));
}

export function taskDir(slug: string[]): string {
  const [course, level, module, task, ...rest] = slug;
  if (!course || !level || !module || !task || rest.length > 0) throw new Error(`not a task slug: ${slug.join("/")}`);
  return join(COURSES, course, level, module, "tasks", task);
}
