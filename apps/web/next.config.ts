import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@ai-assess/types"],
  outputFileTracingRoot: path.join(__dirname, "../.."),
};

export default nextConfig;
