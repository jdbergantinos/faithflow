import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Workspace packages ship raw TypeScript; Next compiles them in-place.
  transpilePackages: ["@faithflow/core", "@faithflow/db", "@faithflow/providers"],
};

export default nextConfig;
