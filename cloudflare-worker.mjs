import { readCoverWidth, optimizedCover } from "./src/lib/edge-covers.ts"
import { readMedia } from "./src/lib/edge-media.ts"
import { canReuseDiscover, discoverPage } from "./src/lib/edge-discover.ts"
import { catalogVersion, publishedBeats } from "./src/lib/catalog-snapshot.ts"
import { builtPage, privateRead } from "./src/lib/edge-store.ts"
import { readBeats, readGuest } from "./src/lib/store-reads.ts"
import pages, { buildId } from "./.open-next/public-pages.mjs"
import { runWithCloudflareRequestContext } from "./.open-next/cloudflare/init.js"
import app from "./.open-next/worker.js"
export * from "./.open-next/worker.js"

const tasks = new Map([
  ["0 0 * * *", "/api/cron/abandoned-cart"],
  ["0 1 * * *", "/api/cron/receipts"],
])

const storeWorker = {
  ...app,
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (url.hostname.endsWith(".workers.dev")) {
      if (!env.PREVIEW_KEY || request.headers.get("X-Store-Preview") !== env.PREVIEW_KEY) {
        return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } })
      }
      const clean = new Request(request)
      clean.headers.delete("X-Store-Preview")
      request = clean
    }
    if (url.hostname === "seniormankp.com" || (url.hostname === "www.seniormankp.com" && url.protocol !== "https:")) {
      url.hostname = "www.seniormankp.com"
      url.protocol = "https:"
      return Response.redirect(url.href, 308)
    }
    if (url.pathname.startsWith("/__kp-render/")) return new Response(null, { status: 404 })
    if (canReuseDiscover(request, url)) {
      return runWithCloudflareRequestContext(request, env, ctx, () => discoverPage(
        url, buildId, caches.default, ctx, async () => catalogVersion(await publishedBeats()),
        source => app.fetch(source, env, ctx),
      ))
    }
    const page = builtPage(request, url, pages)
    if (page) return page
    if (request.method === "GET" && (url.pathname === "/api/beats" || url.pathname === "/api/guest")) {
      const read = url.pathname === "/api/beats" ? readBeats : readGuest
      // Use the same environment and request context as the Next handlers.
      return runWithCloudflareRequestContext(request, env, ctx, async () => privateRead(await read(request)))
    }
    const width = readCoverWidth(request, url)
    if (width && env.IMAGES) {
      return optimizedCover(url, width, env.IMAGES, caches.default, ctx,
        source => env.STORE_MEDIA ? readMedia(source, env.STORE_MEDIA) : app.fetch(source, env, ctx))
    }
    if (env.STORE_MEDIA && url.pathname.startsWith("/api/media/") && ["GET", "HEAD"].includes(request.method)) {
      return readMedia(request, env.STORE_MEDIA)
    }
    return app.fetch(request, env, ctx)
  },
  async scheduled(event, env, ctx) {
    const path = tasks.get(event.cron)
    // Independently opt in. Receipt retries must never turn on cart follow-ups.
    const enabled = path === "/api/cron/receipts" ? env.ENABLE_RECEIPT_RETRIES : env.ENABLE_CART_REMINDERS
    if (enabled !== "true") return
    if (!path || !env.CRON_SECRET) throw new Error("Missing scheduled task configuration")
    const request = new Request("https://www.seniormankp.com" + path, {
      headers: { Authorization: "Bearer " + env.CRON_SECRET },
      redirect: "manual",
    })
    const result = await app.fetch(request, env, ctx)
    if (!result.ok) throw new Error("Scheduled task failed: " + result.status)
  }
}

export default storeWorker
