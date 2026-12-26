import { queryOf, results } from "./neon-fixture"
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { POST } from "../src/app/api/contact/route"
import { serviceClient } from "../src/lib/admin"
import { isMailbox, studioInbox } from "../src/lib/studio-inbox"

const visitor = { name: "Test Artist", email: "artist@example.com", message: "Hello <studio> & team" }
const id = "10000000-0000-4000-8000-000000000001"
const replyId = "20000000-0000-4000-8000-000000000001"
const request = () => new NextRequest("https://store.example.test/api/contact", {
  method:"POST", body:JSON.stringify(visitor), headers:{"Content-Type":"application/json"},
})
function configure() {
  process.env.RESEND_API_KEY = "re_fixture"
  process.env.RESEND_FROM_EMAIL = "studio@example.test"
  process.env.CONTACT_TO_EMAIL = "owner@example.test"
  delete process.env.STUDIO_VAPID_PRIVATE_KEY
}

test("visitor email must be one plain mailbox", () => {
  assert.equal(isMailbox("artist+demo@example.test"), true)
  for (const bad of ["first@example.com,second", "a@b.com\r\ncc:someone", "<name@studio.test>", "a@b.com;another", "a@b.com\0"]) {
    assert.equal(isMailbox(bad), false)
  }
})

test("contact form keeps both paths independent and never forwards unescaped visitor HTML", async t => {
  configure()
  const requests: string[] = []
  let inboxOK = true, mailOK = true
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    const { query, params } = queryOf(init)
    if (query?.includes("consume_request_limit")) return results([{ result: true }])
    requests.push(url.hostname)
    const payload = JSON.parse(String(init?.body))
    if (query?.includes('public."studio_messages"')) {
      assert.deepEqual(params, [visitor.name,visitor.email,visitor.message])
      return inboxOK ? results() : Response.json({message:"Unavailable"}, {status:400})
    }
    assert.equal(url.hostname, "api.resend.com")
    assert.match(payload.html, /Hello &lt;studio&gt; &amp; team/)
    assert.equal(payload.reply_to, visitor.email)
    return mailOK ? Response.json({id:"mail-id"}) : Response.json({message:"Unavailable"}, {status:400})
  })
  for (const [db, mail, status] of [[true,true,200],[false,true,200],[true,false,200],[false,false,502]] as const) {
    inboxOK = db
    mailOK = mail
    assert.equal((await POST(request())).status, status)
  }
  assert.equal(requests.length, 8)
})

test("Studio reply uses only the stored visitor, is retryable, and records only accepted sends", async t => {
  configure()
  const req = request()
  const db = serviceClient()
  const details = { id, replyId, operation:"reply", body:"Thanks for writing", to:"other@example.com" }
  const saved = { id:replyId, body:details.body, sent_at:"", created_at:new Date().toISOString() }
  const emails: { payload:Record<string,string>; key:string|null }[] = []
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    const { query, params } = queryOf(init)
    if (query?.includes("consume_request_limit")) return results([{ result: true }])
    if (query?.includes('public."studio_messages"')) return results([{id,...visitor}])
    if (query?.includes('public."studio_replies"')) {
      if (query.startsWith("insert")) return emails.length
        ? Response.json({code:"23505",message:"duplicate"}, {status:400}) : results()
      if (query.startsWith("update")) {
        saved.sent_at = params.at(-1)!
        return results([saved])
      }
      return results([saved])
    }
    assert.equal(url.hostname, "api.resend.com")
    emails.push({payload:JSON.parse(String(init?.body)),key:new Headers(init?.headers).get("Idempotency-Key")})
    return emails.length === 1 ? Response.json({message:"unavailable"},{status:400}) : Response.json({id:"mail-id"})
  })
  await assert.rejects(studioInbox(req, db, details), /Sending unconfirmed/)
  assert.equal(saved.sent_at, "")
  assert.equal((await studioInbox(req, db, details)).status, 200)
  assert.ok(saved.sent_at)
  assert.equal((await studioInbox(req, db, details)).status, 200)
  await assert.rejects(studioInbox(req, db, { ...details, body:"Different content" }), /changed/)
  assert.equal(emails.length, 2)
  assert.equal(emails[0].key, "studio-reply/" + replyId)
  assert.deepEqual(emails[1], emails[0])
  assert.equal(emails[0].payload.to, visitor.email)
  assert.equal(emails[0].payload.from, "Senior Man KP - Studio <studio@example.test>")
})
