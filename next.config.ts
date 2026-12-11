import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }
    ] }];
  },
  // The catalog shipped with the repo is read at runtime, so it has to travel with the
  // serverless functions that touch the database.
  outputFileTracingIncludes: { "/**": ["./prisma/catalog.db"] },
  experimental: { serverActions: { bodySizeLimit: "2mb" } }
};
export default nextConfig;
