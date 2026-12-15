import { join } from "node:path";
import type { NextConfig } from "next";

const SERVER_URL = process.env.SERVER_URL ?? "http://localhost:3001";

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript sources.
  transpilePackages: ["@embeddit/judge", "@embeddit/runtime"],
  // The Docker image runs a self-contained server; `pnpm start` keeps the regular build.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  outputFileTracingRoot: join(import.meta.dirname, ".."),
  // The browser talks to the server through the site's own origin: the session cookie is first-party, no CORS.
  // Resolved at build time.
  rewrites: async () => [{ source: "/api/:path*", destination: `${SERVER_URL}/:path*` }],
};

export default nextConfig;
