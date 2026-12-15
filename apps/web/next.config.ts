import { join } from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript sources.
  transpilePackages: ["@embeddit/content", "@embeddit/judge", "@embeddit/runtime"],
  // The Docker image runs a self-contained server; `pnpm start` keeps the regular build.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  outputFileTracingRoot: join(import.meta.dirname, "..", ".."),
};

export default nextConfig;
