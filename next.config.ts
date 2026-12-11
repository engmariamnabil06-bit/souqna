import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      // The portfolio embeds the live store in an iframe, so framing is allowed for
      // that one origin instead of being denied outright.
      { key: "Content-Security-Policy", value: "frame-ancestors 'self' https://mariamnabilawad.vercel.app" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }
    ] }];
  },
  experimental: { serverActions: { bodySizeLimit: "2mb" } }
};
export default nextConfig;
