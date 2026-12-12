import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets the Playwright suite build into its own folder without clobbering a running dev server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // photos, logos, screenshots and PDFs go through server actions; Vercel's hard cap is 4.5 MB
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};

export default nextConfig;
