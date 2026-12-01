import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Admin photo uploads (the browser shrinks them first, so they stay well under this).
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};

export default nextConfig;
