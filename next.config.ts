import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Served at yourdomain.com/course-correction so other projects can live on other paths.
  basePath: "/course-correction",
  async redirects() {
    return [
      {
        // Bare domain -> the app. Temporary (307) so the root stays free for a
        // landing page or router later without browsers having cached this.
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
