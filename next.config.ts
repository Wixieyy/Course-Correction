import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/course-correction",
  async redirects() {
    return [
      {
        source: "/",
        destination: "/course-correction",
        basePath: false,
        permanent: false,
      },
    ];
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
