import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Removed 'output: export' — app uses dynamic routes from a live backend (Supabase).
  // Static export cannot pre-enumerate live database IDs at build time.
  trailingSlash: true,
};

export default nextConfig;
