import { canOptimizeCover, coverWidths, PUBLIC_MEDIA_CACHE_SECONDS } from "./public-media"

type Width = typeof coverWidths[number]
type ImageBinding = {
  input: (body: ReadableStream<Uint8Array>) => {
    transform: (options: { width: Width; fit: "scale-down" }) => {
      output: (options: {format: "image/webp"; quality: number}) => Promise<{ response(): Response }>
    }
  }
}

export function readCoverWidth(req: Request, url: URL) {
  if (req.method !== "GET" || req.headers.has("Range") || !canOptimizeCover(url.pathname)) return
  return coverWidths.find(width => url.search === "?w=" + width)
}

// Only the canonical public artwork route can supply pixels. Never forward
// credentials or request headers, and never cache the original on a resize miss.
export async function optimizedCover(
  url: URL, width: Width, images: ImageBinding,
  cache: Pick<Cache, "match" | "put">, ctx: {waitUntil(p: Promise<unknown>): void},
  read: (source: Request) => Promise<Response>,
) {
  const unavailable = () => new Response(null, {status: 503, headers: {"Cache-Control": "private, no-store"}})
  const key = new Request(url.href)
  if (readCoverWidth(key, url) !== width) return unavailable()
  const hit = await cache.match(key).catch(() => undefined)
  if (hit) return hit
  try {
    const source = await read(new Request(url.origin + url.pathname))
    if (source.status !== 200 || !source.body || source.headers.has("Set-Cookie") ||
        !/^image\/(png|jpeg|webp)$/.test(source.headers.get("Content-Type") ?? "")) return unavailable()
    const result = await images.input(source.body).transform({width, fit:"scale-down"})
      .output({format:"image/webp", quality:90})
    const output = result.response()
    if (output.status !== 200 || !output.body || output.headers.get("Content-Type") !== "image/webp") return unavailable()
    const response = new Response(output.body, {headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=" + PUBLIC_MEDIA_CACHE_SECONDS + ", immutable",
      "X-Content-Type-Options": "nosniff",
    }})
    ctx.waitUntil(cache.put(key, response.clone()).catch(() => undefined))
    return response
  } catch {
    return unavailable()
  }
}
