import type { Metadata } from "next";
import { Playground } from "../../../features/playground/Playground";
import { localeParam } from "../../../lib/i18n/server";

export async function generateMetadata({ params }: PageProps<"/[lang]/playground">): Promise<Metadata> {
  const { m } = await localeParam(params);
  return { title: `${m.playground.title} · EmbeddIt` };
}

export default function PlaygroundPage() {
  return <Playground />;
}
