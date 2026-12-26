// Build for the canonical store host without exporting private runtime settings.
const { parseEnv } = require("node:util")
const { existsSync, readFileSync, writeFileSync } = require("node:fs")
const { spawnSync } = require("node:child_process")
const { resolve } = require("node:path")
const local = existsSync(".env.local") ? parseEnv(readFileSync(".env.local", "utf8")) : {}
const env = { ...process.env, NEXT_PUBLIC_SITE_URL:"https://www.seniormankp.com",
  NEXT_TELEMETRY_DISABLED:"1", WRANGLER_SEND_METRICS:"false",
  RESEND_API_KEY:"re_fixture", SUPABASE_SERVICE_ROLE_KEY:"build_only", GUEST_SESSION_SECRET:"unused_build_placeholder" }
for (const name of ["NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY","NEXT_PUBLIC_SUPABASE_URL","NEXT_PUBLIC_SUPABASE_ANON_KEY"]) {
  env[name] = process.env[name] || local[name]
  if (!env[name]) throw new Error("Missing public build setting " + name)
}
if (!env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY.startsWith("pk_live_")) throw new Error("Use the store's live public key for this production build")
function run(args, extra = {}) {
  const task = spawnSync(process.execPath, args, { env:{ ...env, ...extra }, windowsHide:true, stdio:"inherit" })
  if (task.status !== 0) throw new Error("Cloudflare build failed")
}
run(["node_modules/next/dist/bin/next","build"], { NEXT_PRIVATE_STANDALONE:"true" })
const preload = process.platform === "win32" ? ["-r", resolve(__dirname, "cf-junction.cjs")] : []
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
