import type { NextConfig } from "next";

const deploymentId = (process.env.COMMIT_REF || process.env.DEPLOY_ID || "local").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "local";

const nextConfig: NextConfig = {
  deploymentId,
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: ["127.0.0.1", "localhost", "*.trycloudflare.com", "*.loca.lt", "*.lhr.life", "*.pinggy.link"],
  experimental: {
    serverActions: {
      allowedOrigins: ["127.0.0.1", "localhost", "*.trycloudflare.com", "*.loca.lt", "*.lhr.life", "*.pinggy.link"],
    },
  },
  serverExternalPackages: ["@libsql/client", "libsql"],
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
