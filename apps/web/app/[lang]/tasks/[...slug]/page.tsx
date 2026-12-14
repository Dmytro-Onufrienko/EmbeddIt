import { taskSlugs } from "@embeddit/content";
import type { Metadata } from "next";
import { pageTask } from "../../../../features/task/page-task";
import { TaskView } from "../../../../features/task/TaskView";
import { localeParam } from "../../../../lib/i18n/server";

/** Every task is built ahead of time, in every locale; other paths are 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return taskSlugs().map((slug) => ({ slug }));
}

async function load(params: PageProps<"/[lang]/tasks/[...slug]">["params"]) {
  const [{ lang }, { slug }] = await Promise.all([localeParam(params), params]);
  return pageTask(slug, lang);
}

export async function generateMetadata({ params }: PageProps<"/[lang]/tasks/[...slug]">): Promise<Metadata> {
  return { title: `${(await load(params)).title} · EmbeddIt` };
}

export default async function TaskPage({ params }: PageProps<"/[lang]/tasks/[...slug]">) {
  return <TaskView task={await load(params)} />;
}
