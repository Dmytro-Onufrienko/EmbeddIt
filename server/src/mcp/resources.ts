/** MCP resources: read-only text a client can attach as context (the formats, lessons, task statements). */
import { ResourceTemplate, type ReadResourceCallback, type ReadResourceTemplateCallback, type ResourceMetadata } from "@modelcontextprotocol/sdk/server/mcp.js";
import { LESSON_FORMAT, loadLesson, moduleDir, modules } from "../courses/course.ts";
import { taskDir, taskSlugs } from "../tasks/catalog.ts";
import { LOCALES, loadTask, TASK_FORMAT } from "../tasks/task.ts";

type Fixed = { name: string; uri: string; metadata: ResourceMetadata; read: ReadResourceCallback };
type Templated = { name: string; template: ResourceTemplate; metadata: ResourceMetadata; read: ReadResourceTemplateCallback };
export type Resource = Fixed | Templated;

/** Gives the read callback its parameter types (a union does not). */
const templated = (r: Templated): Resource => r;

const isLocale = (value: string): value is (typeof LOCALES)[number] => (LOCALES as readonly string[]).includes(value);

const locale = (value: string | string[]) => {
  const lang = String(value);
  if (!isLocale(lang)) throw new Error(`locale must be one of: ${LOCALES.join(", ")}`);
  return lang;
};

/** A fixed text document. */
const plain = (name: string, title: string, description: string, text: string): Fixed => ({
  name,
  uri: `embeddit://${name}`,
  metadata: { title, description, mimeType: "text/plain" },
  read: (uri) => ({ contents: [{ uri: uri.href, mimeType: "text/plain", text }] }),
});

export const resources: Resource[] = [
  plain("lesson-format", "Lesson format", "Courses, levels, sections and modules, a lesson's Markdown and its quiz.", LESSON_FORMAT),
  plain("task-format", "Task format", "The layout of a task folder: what every file is for.", TASK_FORMAT),
  templated({
    name: "lesson",
    template: new ResourceTemplate("embeddit://lessons/{course}/{level}/{section}/{module}/lesson.{locale}.md", {
      list: async () => ({
        resources: modules().flatMap(({ slug, dir }) => {
          const lesson = loadLesson(dir);
          return lesson
            ? LOCALES.map((l) => ({ uri: `embeddit://lessons/${slug}/lesson.${l}.md`, name: `${lesson.title[l]} (${l})`, mimeType: "text/markdown" }))
            : [];
        }),
      }),
    }),
    metadata: { title: "Lesson", description: "A module's lesson in one locale, as Markdown.", mimeType: "text/markdown" },
    read: async (uri, { course, level, section, module, locale: value }) => {
      const lang = locale(value!);
      const lesson = loadLesson(moduleDir([course, level, section, module].map(String)));
      if (!lesson) throw new Error("this module has no lesson");
      return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: `# ${lesson.title[lang]}\n\n${lesson.content[lang]}` }] };
    },
  }),
  templated({
    name: "statement",
    template: new ResourceTemplate("embeddit://tasks/{course}/{level}/{section}/{module}/{task}/statement.{locale}.md", {
      list: async () => ({
        resources: await Promise.all(
          taskSlugs().flatMap((s) =>
            LOCALES.map(async (l) => ({
              uri: `embeddit://tasks/${s.join("/")}/statement.${l}.md`,
              name: `${(await loadTask(taskDir(s))).statement[l].title} (${l})`,
              mimeType: "text/markdown",
            })),
          ),
        ),
      }),
    }),
    metadata: { title: "Task statement", description: "A task's statement in one locale, as Markdown.", mimeType: "text/markdown" },
    read: async (uri, { course, level, section, module, task, locale: value }) => {
      const lang = locale(value!);
      const statement = (await loadTask(taskDir([course, level, section, module, task].map(String)))).statement[lang];
      return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: `# ${statement.title}\n\n${statement.content}` }] };
    },
  }),
];
