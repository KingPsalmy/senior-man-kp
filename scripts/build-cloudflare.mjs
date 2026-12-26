// Build for the canonical store host without exporting private runtime settings.
import { parseEnv } from "node:util"
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
const local = existsSync(".env.local") ? parseEnv(readFileSync(".env.local", "utf8")) : {}
const env = { ...process.env, NEXT_PUBLIC_SITE_URL:"https://www.seniormankp.com",
  NEXT_TELEMETRY_DISABLED:"1", WRANGLER_SEND_METRICS:"false",
  RESEND_API_KEY:"re_fixture", GUEST_SESSION_SECRET:"unused_build_placeholder" }
for (const name of ["NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY"]) {
  env[name] = process.env[name] || local[name]
  if (!env[name]) throw new Error("Missing public build setting " + name)
}
if (!env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY.startsWith("pk_live_")) throw new Error("Use the store's live public key for this production build")
function run(args, extra = {}) {
  const task = spawnSync(process.execPath, args, { env:{ ...env, ...extra }, windowsHide:true, stdio:"inherit" })
  if (task.status !== 0) throw new Error("Cloudflare build failed")
}
run(["node_modules/next/dist/bin/next","build"], { NEXT_PRIVATE_STANDALONE:"true" })
const preload = process.platform === "win32" ? ["--import", new URL("./cf-junction.mjs", import.meta.url).href] : []
// OpenNext generates a local env module even when --skipNextBuild is used.
// The Worker receives runtime settings through Cloudflare bindings exclusively.
const modulePath = ".open-next/cloudflare/next-env.mjs"
try {
  run([...preload, "node_modules/@opennextjs/cloudflare/dist/cli/index.js","build","--skipNextBuild"])
  if (!existsSync(modulePath)) throw new Error("Check the OpenNext environment module before deployment")
} finally {
  if (existsSync(modulePath)) {
    writeFileSync(modulePath, "export const production = {}, development = {}, test = {};\n")
  }
}

// Embed only public, fully prerendered pages. Keep the build outputs together
// so an old document cannot point to script chunks from a different release.
const { routes } = JSON.parse(readFileSync(".next/prerender-manifest.json", "utf8"))
const pages = {}
for (const path of ["/", "/beatstore", "/beatstore/licensing", "/beatstore/contact",
  "/beatstore/faq", "/beatstore/terms", "/beatstore/privacy"]) {
  const route = routes[path]
  if (route?.routeType !== "page" || route.compute !== "static" ||
      route.response !== "complete" || route.initialRevalidateSeconds !== false) {
    throw new Error("Review dynamic store route before embedding " + path)
  }
  const file = ".next/server/app" + (path === "/" ? "/index" : path)
  const segments = {}
  for (const part of readdirSync(file + ".segments", {recursive:true})) {
    if (!part.endsWith(".segment.rsc")) continue
    const bytes = readFileSync(file + ".segments/" + part)
    // Let Next handle any binary component payloads.
    const body = bytes.toString("utf8")
    if (bytes.equals(Buffer.from(body))) {
      segments["/" + part.replaceAll("\\", "/").slice(0, -".segment.rsc".length)] = body
    }
  }
  pages[path] = { html: readFileSync(file + ".html", "utf8"), segments }
}
const buildId = readFileSync(".next/BUILD_ID", "utf8").trim()
writeFileSync(".open-next/public-pages.mjs", "export const buildId = " + JSON.stringify(buildId) +
  ";\nexport default " + JSON.stringify(pages) + ";\n")
