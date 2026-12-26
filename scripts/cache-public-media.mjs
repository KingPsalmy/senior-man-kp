// R2 media URLs are immutable. Check the actual store headers instead of
// replacing files. New uploads get a fresh key and inherit the route policy.
import nextEnv from "@next/env"
nextEnv.loadEnvConfig(process.cwd())
const site = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://www.seniormankp.com")
const catalog = await fetch(new URL("/api/beats",site), { redirect: "error" })
if (!catalog.ok) throw Error("Catalog unavailable")
const { beats } = await catalog.json()
const sources = new Set(beats.flatMap(beat => [beat.cover_url, beat.preview_url]).filter(Boolean))
for (const src of sources) {
  const url = new URL(src,site)
  if (url.origin !== site.origin || !/^\/api\/media\/(covers|previews)\/[a-f0-9-]+\.(png|jpe?g|webp|mp3)$/.test(url.pathname) || url.search)
    throw Error("Unexpected media link")
  const response = await fetch(url,{ method: "HEAD", redirect: "error" })
  const cache = response.headers.get("cache-control") || ""
  if (!response.ok || !cache.includes("public") || !cache.includes("immutable") || !cache.includes("max-age=2592000"))
    throw Error("Check media caching policy on " + url.pathname)
}
console.log("Verified cache policy for",sources.size,"published store assets")
