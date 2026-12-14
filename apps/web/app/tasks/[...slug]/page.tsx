import type { Metadata } from "next";
import { taskSlugs } from "../../../content/catalog";
import { pageTask } from "../../../content/page-task";
import TaskView from "./TaskView";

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
