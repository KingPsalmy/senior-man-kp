import assert from "node:assert/strict"
import test from "node:test"
import { readFileSync } from "node:fs"
import { optimizedCover, readCoverWidth } from "../src/lib/edge-covers"
import { coverVariant } from "../src/lib/public-media"

const cover = "/api/media/covers/" + "f".repeat(64) + ".png"
const url = new URL(coverVariant(cover, 768), "https://example.test")
const read = (input: string, init?: RequestInit) => {
  const request = new Request(new URL(input, url.origin), init)
  return readCoverWidth(request, new URL(request.url))
}

test("optimization only allows three sizes of public artwork", () => {
  for (const size of [160, 768, 1200] as const)
    assert.equal(read(coverVariant(cover, size)), size)
  for (const input of [cover, cover+"?w=2048", cover+"?w=768&token=value", cover+"?w=160&w=768",
    cover.replace("covers/", "previews/")+"?w=768", "/api/download?w=768", "/admin/studio.html?w=768"])
    assert.equal(read(input), undefined)
  assert.equal(read(url.href,{method:"POST"}),undefined)
  assert.equal(read(url.href,{headers:{Range:"bytes=0-10"}}),undefined)
  assert.equal(coverVariant("https://outside.invalid/image.png",768),"https://outside.invalid/image.png")
})

test("the edge reuses public variants and never saves a failed conversion or a private file", async () => {
  let cached: Response | undefined
  const cache = {match: async () => cached, put: async (_: RequestInfo | URL, value: Response) => { cached = value }}
  let work: Promise<unknown> | undefined
  const ctx = { waitUntil(task: Promise<unknown>) { work = task } }
  const images = { input: () => ({transform: ({width}:{width:number}) => {
    assert.equal(width,768)
    return {output: async () => ({response: () => new Response("small",{headers:{"Content-Type":"image/webp"}})})}
  }}) }
  const error = await optimizedCover(url,768,images,cache,ctx,async () => new Response("private",{headers:{"Set-Cookie":"x=1"}}))
  assert.equal(error.status,503)
  assert.equal(error.headers.get("Cache-Control"),"private, no-store")
  assert.equal(cached,undefined)
  let reads=0
  const source = async (req: Request) => {
    reads++
    assert.equal(req.url,url.origin+cover)
    assert.equal(req.headers.has("cookie"),false)
    return new Response("original",{headers:{"Content-Type":"image/png"}})
  }
  const response = await optimizedCover(url,768,images,cache,ctx,source)
  assert.equal(await response.text(),"small")
  await work
  assert.equal((await optimizedCover(url,768,images,cache,ctx,source)).headers.get("Content-Type"),"image/webp")
  assert.equal(reads,1)
})

test("Cloudflare supports the no-redirect Studio push transport and keeps Studio's installed identity", () => {
  const config=JSON.parse(readFileSync("wrangler.jsonc","utf8"))
  assert.ok(config.compatibility_flags.includes("fetch_redirect_error") || config.compatibility_date >= "2026-12-22")
  const manifest=JSON.parse(readFileSync("public/admin/studio.webmanifest","utf8"))
  assert.equal(manifest.id,"/admin/studio.html")
  assert.equal(manifest.start_url,manifest.id)
  assert.equal(manifest.scope,"/admin/")
  const worker=readFileSync("public/admin/sw.js","utf8")
  const html=readFileSync("public/admin/studio.html","utf8")
  const css=readFileSync("public/admin/studio.css","utf8")
  assert.doesNotMatch(html + worker + JSON.stringify(manifest), /kp-(face|head)|studio-face/)
  assert.match(css, /body\[data-loading\] \.studio-mark \{ animation:studio-pulse/)
  assert.match(css, /prefers-reduced-motion:reduce/)
  for(const size of [192,512]) {
    const icon = manifest.icons.find((item:{sizes:string})=>item.sizes===size+"x"+size)
    const file=readFileSync("public"+icon.src)
    assert.equal(file.readUInt32BE(16),size)
    assert.equal(file.readUInt32BE(20),size)
    assert.ok(html.includes(icon.src))
    if (size===192) {
      assert.ok(worker.includes(icon.src))
      assert.ok(file.equals(readFileSync("src/app/icon.png")))
    }
  }
})
