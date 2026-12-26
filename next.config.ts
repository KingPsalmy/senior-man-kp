import type { NextConfig } from "next"
import { storePages } from "./src/lib/store-routes"
import { securityHeaders } from "./src/lib/response-headers"

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: [],
    maximumRedirects: 0,
    minimumCacheTTL: 86400,
    qualities: [75, 90],
  },
  async redirects() {
    return [
      ...storePages.map((page) => ({
        source: `/${page}`,
        destination: `/beatstore/${page}`,
        permanent: true,
      })),
      { source: "/store", destination: "/beatstore/beats", permanent: true },
      { source: "/beat/:slug", destination: "/beatstore/:slug", permanent: true },
      { source: "/store/beat/:slug", destination: "/beatstore/:slug", permanent: true },
    ]
  },
  async headers() {
    return [
      { source: "/:path*", headers: Object.entries(securityHeaders).map(([key, value]) => ({ key, value })) },
      // The media handler opts successful public cover and preview responses into caching.
      { source: "/api/:path((?!media/(?:covers|previews)/).*)", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "private, no-store" }] },
      { source: "/media/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/download", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
      { source: "/success", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
      { source: "/beatstore/download", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
      { source: "/beatstore/success", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
    ]
  },
}
export default nextConfig
