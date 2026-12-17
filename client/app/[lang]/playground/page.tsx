import type { Metadata } from "next";
import { Playground } from "../../../features/playground/Playground";
import { localeParam } from "../../../lib/i18n/server";

export const generateMetadata = async ({ params }: PageProps<"/[lang]/playground">): Promise<Metadata> => {
  const { m } = await localeParam(params);
  return { title: `${m.playground.title} · EmbeddIt` };
};

const PlaygroundPage = () => {
  return <Playground />;
};
export default PlaygroundPage;
