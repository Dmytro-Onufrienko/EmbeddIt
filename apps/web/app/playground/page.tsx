import type { Metadata } from "next";
import Playground from "./Playground.tsx";

export const metadata: Metadata = { title: "Playground · EmbeddIt" };

export default function PlaygroundPage() {
  return <Playground />;
}
