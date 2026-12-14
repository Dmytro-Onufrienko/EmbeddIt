import { taskSlugs } from "@embeddit/content";
import type { Metadata } from "next";
import { pageTask } from "../../../features/task/page-task";
import { TaskView } from "../../../features/task/TaskView";

/** Every task is built ahead of time; other paths are 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return taskSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/tasks/[...slug]">): Promise<Metadata> {
  const { title } = await pageTask((await params).slug);
  return { title: `${title} · EmbeddIt` };
}

export default async function TaskPage({ params }: PageProps<"/tasks/[...slug]">) {
  return <TaskView task={await pageTask((await params).slug)} />;
}
