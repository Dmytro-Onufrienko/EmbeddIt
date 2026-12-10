import Link from "next/link";

export default function Home() {
  return (
    <main>
      <h1>EmbeddIt</h1>
      <p>C, C++, Rust and embedded development in the browser.</p>
      <p>
        <Link href="/playground">Open the playground</Link>
      </p>
    </main>
  );
}
