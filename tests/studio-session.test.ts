import test from "node:test"
import assert from "node:assert/strict"
import { queryOf, results } from "./neon-fixture"
import { adminUser, finishLogin, endLogin } from "../src/lib/admin-auth"
import { createHash } from "node:crypto"

const req = (cookie = "") => new Request("https://example.com/api/admin/session", { headers: { cookie } })
const challenge = "f".repeat(64)
const hash = (s: string) => createHash("sha256").update(s).digest("hex")

test("Studio binds single-use codes to their browser, remembers a signed-in phone and revokes it on logout", async t => {
  let tokenHash = ""
  let used = false
  const admin = { id: "admin", email: "admin@example.invalid" }
  t.mock.method(globalThis, "fetch", async (_input: unknown, init?: RequestInit) => {
    const {query,params} = queryOf(init)
    if (query.includes("consume_request_limit")) return results([{ result: true }])
    if (query.includes("update public.admin_challenges")) {
      assert.match(query, /attempts<5 and expires_at>now/)
      if (used || params[1] !== hash(challenge) || params[0] !== hash(challenge + ":12345678")) return results()
      used = true
      tokenHash = params[2]
      return results([{ admin_id: admin.id }])
    }
    if (query.includes("delete from public.admin_sessions")) {
      assert.equal(params[0],tokenHash)
      tokenHash = ""
      return results()
    }
    assert.match(query,/join public.admin_users/)
    return results(tokenHash && tokenHash === params[0] ? [admin] : [])
  })
  const open = req("kp_challenge=" + challenge)
  await assert.rejects(finishLogin(req(), "12345678"))
  await assert.rejects(finishLogin(open, "12345677"))
  const result = await finishLogin(open, "12345678")
  const header = result.headers.get("set-cookie")!
  assert.match(header,/HttpOnly; SameSite=Lax; Max-Age=31536000/)
  await assert.rejects(finishLogin(open, "12345678"))
  const device = req(header.split(";")[0])
  assert.deepEqual(await adminUser(device),admin)
  assert.deepEqual(await adminUser(device),admin)
  await endLogin(device,admin,false)
  assert.equal(await adminUser(device),null)
})
