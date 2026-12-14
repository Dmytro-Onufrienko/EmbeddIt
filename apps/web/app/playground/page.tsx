import type { Metadata } from "next";
import { Playground } from "../../features/playground/Playground";

export const metadata: Metadata = { title: "Playground · EmbeddIt" };

export default function PlaygroundPage() {
  return <Playground />;
}
