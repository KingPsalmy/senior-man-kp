import test from "node:test"
import assert from "node:assert/strict"
import { builtPage, privateRead } from "../src/lib/edge-store"
import { readMedia } from "../src/lib/edge-media"
import { canReuseDiscover, discoverPage } from "../src/lib/edge-discover"
import { catalogVersion } from "../src/lib/catalog-snapshot"
import { securityHeaders } from "../src/lib/response-headers"

const home = new URL("https://www.seniormankp.com/beatstore")
const pages = { "/beatstore": { html: "<html>Store</html>", segments: { "/_tree": "segment" } } }

test("prebuilt pages keep security headers and never substitute HTML for a router response", async () => {
  const response = builtPage(new Request(home), home, pages)!
  assert.equal(await response.text(), pages["/beatstore"].html)
  for (const [key, value] of Object.entries(securityHeaders)) assert.equal(response.headers.get(key), value)
  assert.equal(builtPage(new Request(home, {method:"HEAD"}), home, pages)?.body, null)
  const prefetch = { RSC: "1", "next-router-prefetch": "1", "next-router-segment-prefetch": "/_tree" }
  const segment = builtPage(new Request(home, { headers: prefetch }), home, pages)!
  assert.equal(segment.headers.get("content-type"), "text/x-component")
  assert.equal(await segment.text(), "segment")
  for (const from of ["/", "/beatstore"]) {
    const req = new Request(home, {headers: { ...prefetch, "next-url": from }})
    assert.equal(await builtPage(req, home, pages)?.text(), "segment")
  }
  for (const headers of [
    { RSC: "1" }, { "next-url": "/" }, { ...prefetch, "next-url": "/admin" }, { "next-action": "test" }, { "next-router-state-tree": "[]" },
    { ...prefetch, "next-router-segment-prefetch": "constructor" },
    { cookie: "__prerender_bypass=test" }, { authorization: "Bearer token" },
  ] as HeadersInit[]) {
    assert.equal(builtPage(new Request(home, {headers}), home, pages), undefined)
  }
  for (const path of ["/admin", "/beatstore/cart", "/beatstore/download", "/beatstore?_rsc=x"]) {
    const url = new URL(path, home)
    assert.equal(builtPage(new Request(url), url, pages), undefined)
  }
  assert.equal(builtPage(new Request(home, {method:"POST"}), home, pages), undefined)
})

test("guest responses are never shared, including errors and renewed cookies", () => {
  for (const status of [200, 400, 503]) {
    const cookie = "test=fixture; Secure; HttpOnly"
    const res = privateRead(Response.json({}, {status, headers:{"Set-Cookie": cookie}}))
    assert.equal(res.headers.get("Cache-Control"), "private, no-store")
    assert.equal(res.headers.get("Set-Cookie"), cookie)
    assert.equal(res.status, status)
  }
})

test("only the unfiltered Discover page or exact store navigation can reuse a render", () => {
  const doc = new URL("/beatstore/beats", home)
  const url = new URL("/beatstore/beats?_rsc=PLULLei0X4OP2yv5", home)
  const headers = {
    RSC: "1", "Next-Url": "/beatstore",
    "Next-Router-State-Tree": encodeURIComponent('["",{"children":["(public)",{"children":["beatstore",{"children":["__PAGE__",{},null,null,160]},null,null,96]},null,null,96]},null,null,80]'),
  }
  assert.ok(canReuseDiscover(new Request(doc), doc))
  assert.ok(canReuseDiscover(new Request(url, {headers}), url))
  assert.ok(!canReuseDiscover(new Request(url), url))
  assert.ok(!canReuseDiscover(new Request(doc, {headers}), doc))
  assert.ok(!canReuseDiscover(new Request(url, {headers:{...headers, "Next-Url":"/admin"}}), url))
  assert.ok(!canReuseDiscover(new Request(url, {headers:{...headers, "Next-Router-State-Tree":"[]"}}), url))
  url.searchParams.set("genre", "highlife")
  assert.ok(!canReuseDiscover(new Request(url, {headers}), url))
})

test("Discover checks current public rows before reusing the anonymous render", async () => {
  const url = new URL("/beatstore/beats", home)
  const initial = [{ id: 1, price: 20 }, { id: 2, price: 30 }]
  const stored = new Map<string, { html: string; headers: Headers }>()
  const cache = {
    async match(key: RequestInfo | URL) {
      const entry = stored.get((key as Request).url)
      return entry && new Response(entry.html, {headers: entry.headers})
    },
    async put(key: RequestInfo | URL, value: Response) {
      stored.set((key as Request).url, {html: await value.text(), headers: value.headers})
    },
  }
  const tasks: Promise<unknown>[] = []
  const ctx = {waitUntil(p: Promise<unknown>) { tasks.push(p) }}
  let renders = 0
  async function visit(rows: unknown[], build = "a") {
    const response = await discoverPage(url, build, cache, ctx, async () => catalogVersion(rows), async req => {
      assert.equal(req.headers.has("cookie"), false)
      assert.equal(req.url, url.href)
      renders++
      return new Response('<html><meta name="kp-catalog" content="' + catalogVersion(rows) + '"/>' +
        JSON.stringify(rows) + '</html>', {headers:{"Content-Type":"text/html"}})
    })
    await Promise.all(tasks)
    assert.ok((await response.text()).includes(JSON.stringify(rows)))
  }
  await visit(initial)
  await visit(initial)
  assert.equal(renders, 1)
  await visit([{ id: 1, price: 25 }, initial[1]])
  await visit([initial[1]])
  await visit([])
  await visit([], "new-build")
  assert.equal(renders, 5)
  for (const doc of [
    new Response("<html>Retry</html>", {headers:{"Content-Type":"text/html"}}),
    new Response('<html><meta name="kp-catalog" content="' + catalogVersion([]) + '"/></html>',
      {headers:{"Content-Type":"text/html", "Set-Cookie":"private=1"}}),
  ]) {
    await discoverPage(url, "other", cache, ctx, async () => catalogVersion([]), async () => doc)
    await Promise.all(tasks)
    assert.equal(stored.size, 2)
  }
})

test("R2 serves only eligible immutable media and preserves audio range semantics", async () => {
  const hash = "a".repeat(64)
  const preview = "previews/" + hash + ".mp3"
  const metadata = { size: 10, httpEtag: '"abc"' }
  let reads = 0
  const bucket = {
    async head() { reads++; return metadata },
    async get(key: string, options?: { range: { offset: number; length: number } }) {
      reads++
      assert.equal(key, "store/v1/" + preview)
      const {offset, length} = options?.range ?? { offset: 0, length: 10 }
      return { ...metadata, body: new Response("0123456789".slice(offset, offset + length)).body! }
    },
  }
  const request = (path: string, range = "", method = "GET") => readMedia(new Request(
    new URL("/api/media/" + path, home), { method, headers: range ? {range} : {} }), bucket)
  for (const path of ["wavs/" + hash + ".wav", "stems/private.zip", "licenses/file.pdf", "covers/x.svg"]) {
    const invalid = await request(path)
    assert.equal(invalid.status, 404)
    assert.match(invalid.headers.get("Cache-Control")!, /no-store/)
  }
  assert.equal((await request(preview, "bytes=0-3,6-7")).status, 416)
  assert.equal(reads, 0)
  const head = await request(preview, "bytes=0-2", "HEAD")
  assert.equal(head.status, 206)
  assert.equal(head.headers.get("content-range"), "bytes 0-2/10")
  assert.equal(head.body, null)
  assert.equal(reads, 1)
  for (const [range, expected] of [["", "0123456789"], ["bytes=4-6", "456"], ["bytes=-3", "789"],
    ["bytes=7-", "789"], ["bytes=8-55", "89"]]) {
    const response = await request(preview, range)
    assert.equal(response.status, range ? 206 : 200)
    assert.match(response.headers.get("Cache-Control")!, /immutable/)
    assert.equal(response.headers.get("Content-Length"), String(expected.length))
    assert.equal(await response.text(), expected)
  }
  for (const range of ["bytes=3-1", "bytes=-0", "bytes=10-"]) assert.equal((await request(preview, range)).status, 416)
})
