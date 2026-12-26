import { mediaType } from "./media-key"
import { PUBLIC_MEDIA_CACHE_SECONDS } from "./public-media"
import { securityHeaders } from "./response-headers"

type MediaInfo = { size: number; httpEtag: string }
type MediaRange = { offset: number; length: number }
type MediaBucket = {
  head(key: string): Promise<MediaInfo | null>
  get(key: string, options?: { range: MediaRange }): Promise<(MediaInfo & { body: ReadableStream }) | null>
}

function unavailable(status: number, size?: number) {
  const headers = new Headers({ ...securityHeaders, "Cache-Control": "private, no-store" })
  if (status === 416 && size !== undefined) headers.set("Content-Range", "bytes */" + size)
  return new Response(null, { status, headers })
}

// The same immutable public keys as the Next route. Never dispatch a request
// for an arbitrary object in the store's private bucket.
export async function readMedia(req: Request, bucket: MediaBucket) {
  const path = new URL(req.url).pathname
  if (!path.startsWith("/api/media/") || !["GET", "HEAD"].includes(req.method)) return unavailable(404)
  const key = path.slice("/api/media/".length)
  const mime = mediaType(key)
  if (!mime) return unavailable(404)
  const name = "store/v1/" + key
  const range = req.headers.get("range")
  const parts = range?.match(/^bytes=(\d{0,15})-(\d{0,15})$/)
  if (range !== null && (!parts || (!parts[1] && !parts[2]))) return unavailable(416)

  try {
    const head = req.method === "HEAD"
    const meta = head || parts ? await bucket.head(name) : null
    if ((head || parts) && !meta) return unavailable(404)
    let slice: MediaRange | undefined
    if (parts && meta) {
      const start = parts[1] ? Number(parts[1]) : Math.max(0, meta.size - Number(parts[2]))
      const end = parts[1] && parts[2] ? Math.min(Number(parts[2]), meta.size - 1) : meta.size - 1
      if (start > end) return unavailable(416, meta.size)
      slice = { offset: start, length: end - start + 1 }
    }
    const file = head ? null : await bucket.get(name, slice ? { range: slice } : undefined)
    const info = head ? meta : file
    if (!info) return unavailable(404)
    const headers = new Headers({
      ...securityHeaders,
      "Content-Type": mime,
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=" + PUBLIC_MEDIA_CACHE_SECONDS + ", immutable",
      "Content-Length": String(slice?.length ?? info.size),
      ETag: info.httpEtag,
    })
    if (slice) headers.set("Content-Range", `bytes ${slice.offset}-${slice.offset + slice.length - 1}/${info.size}`)
    return new Response(file?.body ?? null, { headers, status: slice ? 206 : 200 })
  } catch {
    return unavailable(503)
  }
}
