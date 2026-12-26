import { securityHeaders } from "./response-headers"
import { isDocument, isPageRead } from "./edge-store"

type PageCache = Pick<Cache, "match" | "put">

// Only the exact store-home navigation is reusable. This is the Next router
// tree for that page. A different origin page or Next format falls back to Next.
const homeTree = encodeURIComponent(JSON.stringify(["", { children: [
  "(public)", { children: ["beatstore", { children: ["__PAGE__", {}, null, null, 160] }, null, null, 96] },
  null, null, 96,
] }, null, null, 80]))

export function canReuseDiscover(req: Request, url: URL) {
  if (url.pathname !== "/beatstore/beats" || req.method !== "GET" || !isPageRead(req)) return false
  if (!url.search) return isDocument(req, url)
  return /^\?_rsc=[a-zA-Z0-9_-]{16}$/.test(url.search) && req.headers.get("rsc") === "1" &&
    req.headers.get("next-url") === "/beatstore" && req.headers.get("next-router-state-tree") === homeTree &&
    !req.headers.has("next-router-prefetch") && !req.headers.has("next-router-segment-prefetch")
}

// Only render anonymous requests. Separate Next component responses from
// documents, and vary them by both the build and Next's cache-busting key.
export async function discoverPage(
  url: URL, buildId: string, cache: PageCache, ctx: { waitUntil(p: Promise<unknown>): void },
  currentVersion: () => Promise<string>, render: (request: Request) => Promise<Response>,
) {
  const component = Boolean(url.search)
  const type = component ? "text/x-component" : "text/html"
  const key = new Request(url.origin + "/__kp-render/" + buildId + "/discover" + url.search)
  const hit = await cache.match(key).catch(() => undefined)
  if (hit) {
    const version = await currentVersion().catch(() => null)
    if (version && hit.headers.get("X-Catalog-Version") === version) {
      return new Response(hit.body, { headers: {
        ...securityHeaders, "Content-Type": component ? type : "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        Vary: "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch, Accept-Encoding",
      } })
    }
    await hit.body?.cancel().catch(() => undefined)
  }

  const headers = new Headers({ Accept: type })
  if (component) {
    headers.set("RSC", "1")
    headers.set("Next-Url", "/beatstore")
    headers.set("Next-Router-State-Tree", homeTree)
  }
  const doc = await render(new Request(url.origin + "/beatstore/beats" + url.search, { headers }))
  if (doc.status === 200 && doc.headers.get("content-type")?.startsWith(type) &&
      !doc.headers.has("set-cookie") && !doc.headers.has("content-encoding")) {
    ctx.waitUntil(doc.clone().text().then(async body => {
      // The marker is emitted from the same rows used in this specific render.
      // Never store Next error output or the retry screen on a database failure.
      const version = component
        ? body.match(/"name":"kp-catalog","content":"([a-f0-9]{64})"/)?.[1]
        : body.match(/<meta name="kp-catalog" content="([a-f0-9]{64})"/)?.[1]
      if (!version || body.includes("__next_error__") || body.includes('id="__next-page-redirect"') ||
          (component ? body.includes(":E{") : !body.includes("</html>"))) return
      await cache.put(key, new Response(body, { headers: {
        "Cache-Control": "public, max-age=1800", "Content-Type": component ? type : "text/html; charset=utf-8",
        "X-Catalog-Version": version,
      } }))
    }).catch(() => undefined))
  }
  return doc
}
