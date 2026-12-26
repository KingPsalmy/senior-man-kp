import type { NextConfig } from "next"
import { storePages } from "./src/lib/store-routes"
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
      { source: "/:path*", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self' https://checkout.paystack.com" },
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
      ] },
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
