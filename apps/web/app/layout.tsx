import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "EmbeddIt",
  description: "Learn C, C++, Rust and embedded development in the browser",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <nav aria-label="Main">
            <Link href="/" className="brand">
              EmbeddIt
            </Link>
            <Link href="/playground">Playground</Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
