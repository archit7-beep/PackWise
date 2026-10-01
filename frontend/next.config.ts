import type { NextConfig } from "next";

const nextConfig: NextConfig = {

  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: "https://api.packwise.dpdns.org/api/v1/:path*",
      },
      {
        source: "/health",
        destination: "https://api.packwise.dpdns.org/health",
      },
      {
        source: "/uploads/:path*",
        destination: "https://api.packwise.dpdns.org/uploads/:path*",
      },
    ];
  },


};

export default nextConfig;

