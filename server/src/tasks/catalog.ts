/** Where tasks live: content/courses/<course>/<level>/<section>/<module>/tasks/<task>, addressed by the slug [course, level, section, module, task]. */
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

/** content/courses at the repo root, found from the working directory: any app or package of the repo works. */
function findCourses(dir: string): string {
  const courses = join(dir, "content", "courses");
  if (existsSync(courses)) return courses;
  const parent = dirname(dir);
  if (parent === dir) throw new Error(`content/courses not found above ${process.cwd()}`);
  return findCourses(parent);
}

export const COURSES = findCourses(process.cwd());

/** Folders under COURSES/<path>. The web app reads content at build time only, so bundlers need not trace it. */
function sub(...path: string[]): string[] {
  const dir = join(/* turbopackIgnore: true */ COURSES, ...path);
  return existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : [];
}

export function taskSlugs(): string[][] {
  return sub().flatMap((c) => sub(c).flatMap((l) => sub(c, l).flatMap((s) => sub(c, l, s).flatMap((m) => sub(c, l, s, m, "tasks").map((t) => [c, l, s, m, t])))));
}

/** Folder names only: a slug from outside (the MCP server) cannot climb out with "..". */
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

export function taskDir(slug: string[]): string {
  if (slug.length !== 5 || !slug.every((s) => SEGMENT.test(s))) throw new Error(`not a task slug: ${slug.join("/")}`);
  return join(COURSES, ...slug.slice(0, 4), "tasks", slug[4]!);
}
