import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build mandiri untuk image produksi: cukup node + hasil build, tanpa npm
  output: "standalone",
  // Jangan kirim header "X-Powered-By: Next.js"
  poweredByHeader: false,
  devIndicators: {
    position: "bottom-right",
  },
  experimental: {
    agentFeedback: true,
  },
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
