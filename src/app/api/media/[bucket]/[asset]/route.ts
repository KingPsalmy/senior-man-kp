import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3"
import { mediaType } from "@/lib/media-key"
import { storeBucket } from "@/lib/r2"
import { PUBLIC_MEDIA_CACHE_SECONDS } from "@/lib/public-media"

type Context = { params: Promise<{ bucket: string; asset: string }> }

function unavailable(status: number) {
  return new Response(null, { status, headers: { "Cache-Control": "private, no-store" } })
}

export async function GET(req: Request, ctx: Context) {
  const { bucket, asset } = await ctx.params
  const key = bucket + "/" + asset
  const mime = mediaType(key)
  if (!mime) return unavailable(404)
  const range = req.headers.get("range")
  if (range && !/^bytes=(?:\d{1,15}-\d{0,15}|-\d{1,15})$/.test(range))
    return unavailable(416)

  const input = { Bucket: process.env.R2_BUCKET_NAME!, Key: "store/v1/" + key, Range: range || undefined }
  try {
    const client = storeBucket()
    const file = req.method === "HEAD" ? await client.send(new HeadObjectCommand(input))
      : await client.send(new GetObjectCommand(input))
    const headers = new Headers({
      "Content-Type": mime,
      "X-Content-Type-Options": "nosniff",
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=" + PUBLIC_MEDIA_CACHE_SECONDS + ", immutable",
    })
    if (file.ETag) headers.set("ETag", file.ETag)
    if (file.ContentLength !== undefined) headers.set("Content-Length", String(file.ContentLength))
    if (file.ContentRange) headers.set("Content-Range", file.ContentRange)
    const body = "Body" in file && file.Body ? file.Body.transformToWebStream() : null
    return new Response(body, { headers, status: file.ContentRange ? 206 : 200 })
  } catch (e) {
    const code = (e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
    return unavailable(code === 404 || code === 416 ? code : 503)
  }
}
export const HEAD = GET
