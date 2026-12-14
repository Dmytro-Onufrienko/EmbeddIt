import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript sources.
  transpilePackages: ["@embeddit/content", "@embeddit/judge", "@embeddit/runtime"],
};

export default nextConfig;
