import { securityHeaders } from "./response-headers"

type BuiltPage = { html: string; segments: Record<string, string> }
const vary = "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch, Accept-Encoding"

// Only handle ordinary page views and exact, prebuilt Next segment prefetches.
// Actions, draft mode, router updates and unknown segments must go through Next.
export function isPageRead(req: Request) {
  return (req.method === "GET" || req.method === "HEAD") &&
    !["authorization", "range", "content-type", "next-action",
      "x-prerender-revalidate", "x-next-revalidated-tags"].some(name => req.headers.has(name)) &&
    !req.headers.get("cookie")?.includes("__prerender_bypass")
}

export function isDocument(req: Request, url: URL) {
  return !req.headers.has("next-router-state-tree") && !req.headers.has("next-url") && !url.searchParams.has("_rsc") && !req.headers.has("rsc") &&
    !req.headers.has("next-router-prefetch") && !req.headers.has("next-router-segment-prefetch") &&
    !req.headers.get("accept")?.includes("text/x-component")
}

export function builtPage(req: Request, url: URL, pages: Record<string, BuiltPage>) {
  if (!Object.hasOwn(pages, url.pathname) || !isPageRead(req)) return
  const page = pages[url.pathname]
  const headers = new Headers({ ...securityHeaders, Vary: vary, "X-Nextjs-Prerender": "1",
    "Cache-Control": "public, max-age=0, must-revalidate" })
  let data: string
  if (isDocument(req, url)) {
    data = page.html
    headers.set("Content-Type", "text/html; charset=utf-8")
    headers.set("X-Nextjs-Stale-Time", "300")
  } else {
    // Next-Url identifies the page the visitor came from. These fixed public
    // segments have no intercepting routes and are independent of that page.
    const from = req.headers.get("next-url")
    if (from && from !== "/" && from !== "/beatstore" && !from.startsWith("/beatstore/")) return
    const segment = req.headers.get("next-router-segment-prefetch")
    if (req.headers.has("next-router-state-tree") || !segment || req.headers.get("rsc") !== "1" || req.headers.get("next-router-prefetch") !== "1" ||
        !Object.hasOwn(page.segments, segment)) return
    data = page.segments[segment]
    headers.set("Cache-Control", "private, no-store")
    headers.set("Content-Type", "text/x-component")
    headers.set("X-Nextjs-Postponed", "2")
  }
  return new Response(req.method === "HEAD" ? null : data, { headers })
}

export function privateRead(response: Response) {
  for (const [name, value] of Object.entries(securityHeaders)) response.headers.set(name, value)
  response.headers.set("Cache-Control", "private, no-store")
  return response
}
