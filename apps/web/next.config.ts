import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript sources.
  transpilePackages: ["@embeddit/content", "@embeddit/judge", "@embeddit/runtime"],
  // Runs the reference solutions at build time (features/task/page-task.ts); loaded by Node, not bundled.
  serverExternalPackages: ["@yowasp/clang"],
};

export default nextConfig;
