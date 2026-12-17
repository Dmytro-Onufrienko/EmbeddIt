import type { Metadata } from "next";
import { cache } from "react";
import { pageTask } from "../../../../features/task/page-task";
import { TaskView } from "../../../../features/task/TaskView";
import { localeParam } from "../../../../lib/i18n/server";

/** One request to the server per render, shared by the metadata and the page. */
const load = cache(async (params: PageProps<"/[lang]/tasks/[...slug]">["params"]) => {
  const [{ lang }, { slug }] = await Promise.all([localeParam(params), params]);
  return pageTask(slug, lang);
});

export const generateMetadata = async ({ params }: PageProps<"/[lang]/tasks/[...slug]">): Promise<Metadata> => {
  return { title: `${(await load(params)).title} · EmbeddIt` };
};

const TaskPage = async ({ params }: PageProps<"/[lang]/tasks/[...slug]">) => {
  return <TaskView task={await load(params)} />;
};
export default TaskPage;
