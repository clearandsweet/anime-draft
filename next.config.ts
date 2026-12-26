import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/decks-2026", destination: "/decks-2026/index.html" }];
  },
  images: {
    // The alternate Cloudflare build has no Next image endpoint.
    unoptimized: process.env.VERCEL !== "1",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.ytimg.com",
      },
    ],
  },
};

export default nextConfig;
