import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Runs the reference solutions at build time (content/page-task.ts); loaded by Node, not bundled.
  serverExternalPackages: ["@yowasp/clang"],
};

export default nextConfig;
