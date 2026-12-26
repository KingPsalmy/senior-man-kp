import { queryOf, results } from "./neon-fixture"
import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { PGlite } from "@electric-sql/pglite"
import * as webpush from "web-push"
import { parseDevice, reportSale, sendStudioPush, studioAfter } from "../src/lib/studio-push"

test("push subscriptions only target known browser push services", () => {
  const keys = { p256dh: webpush.generateVAPIDKeys().publicKey, auth: Buffer.alloc(16).toString("base64url") }
  for (const host of ["fcm.googleapis.com", "web.push.apple.com", "updates.push.services.mozilla.com"]) {
    const endpoint = "https://" + host + "/test"
    assert.equal(parseDevice({ endpoint, keys }).endpoint, endpoint)
  }
  for (const endpoint of ["http://fcm.googleapis.com/test", "https://localhost/test", "https://example.com/test", "https://fcm.googleapis.com.example.org/test", "https://web.push.apple.com:1234/test"])
    assert.throws(() => parseDevice({ endpoint, keys }))
  assert.throws(() => parseDevice({ endpoint: "https://fcm.googleapis.com/test", keys: {} }))
})

test("unconfigured push cannot interrupt checkout and test orders do not notify", async () => {
  delete process.env.STUDIO_VAPID_PRIVATE_KEY
  let called = false
  studioAfter(async () => { called = true })
  await reportSale("TEST_demo")
  assert.equal(called, false)
})

test("sale alerts use paid order details and leave buyer information out of notifications", async t => {
  const requests: string[] = []
  const pending = { id: "order", total: 90000, items: [{ title: "Sample", license_type: "exclusive" }] }
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const { query, params } = queryOf(init)
    if (query.includes('public."orders"')) {
      requests.push("orders")
      assert.deepEqual(params, ["paid", "live-example"])
      assert.match(query, /select t\."id",t\."total",t\."items"/)
      return results([pending])
    }
    requests.push("studio_alerts")
    assert.match(query, /insert into public\."studio_alerts".*on conflict \("event_key"\) do nothing/)
    assert.deepEqual(Object.fromEntries(["event_key","kind","order_id","title","body"].map((key,i)=>[key,params[i]])), {
      kind: "sale", title: "Exclusive license sold", body: "Sample · exclusive · ₦90,000",
      event_key: "sale:live-example", order_id: "order"
    })
    return results()
  })
  await reportSale("live-example")
  assert.deepEqual(requests, ["orders", "studio_alerts"])
})

test("a saved beat sold exclusively reports the tier, amount and favorite status once per paid reference", async t => {
  delete process.env.STUDIO_VAPID_PRIVATE_KEY
  const id = "10000000-0000-4000-8000-000000000001"
  let recorded = false
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const { query, params } = queryOf(init)
    if (query.includes('public."orders"')) return results([{
      id, total:180000, items:[{ beat_id:id, license_type:"exclusive", title:"After Hours" }],
    }])
    if (query.includes('public."favorites"')) {
      assert.deepEqual(params, [id, "1"])
      return results([{beat_id:id}])
    }
    assert.match(query, /insert into public\."studio_alerts"/)
    const alert = { event_key:params[0],title:params[3],body:params[4] }
    assert.equal(alert.title, "Exclusive license sold · Favorited")
    assert.equal(alert.body,"After Hours · exclusive · ₦180,000")
    assert.equal(alert.event_key,"sale:SMKP-example")
    recorded = true
    return results()
  })
  await reportSale("SMKP-example")
  assert.ok(recorded)
})

test("browser push uses encrypted content over fetch and refuses redirects", async t => {
  const vapid = webpush.generateVAPIDKeys()
  process.env.STUDIO_VAPID_PRIVATE_KEY = vapid.privateKey
  process.env.STUDIO_VAPID_PUBLIC_KEY = vapid.publicKey
  const endpoint = "https://fcm.googleapis.com/fixture"
  let sent = false
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    assert.equal(String(input), endpoint)
    assert.equal(init?.redirect,"error")
    assert.equal(init?.method,"POST")
    assert.ok(init?.body instanceof Uint8Array)
    assert.equal(Buffer.from(init.body).includes("New store message"),false)
    sent = true
    return results()
  })
  try {
    await sendStudioPush({endpoint, p256dh:webpush.generateVAPIDKeys().publicKey,auth_key:Buffer.alloc(16).toString("base64url")},
      {title:"New store message",body:"Open Inbox",id:"test"})
    assert.ok(sent)
  } finally {
    delete process.env.STUDIO_VAPID_PRIVATE_KEY
    delete process.env.STUDIO_VAPID_PUBLIC_KEY
  }
})

test("studio API rejects cross-site changes", async () => {
  const { POST } = await import("../src/app/api/admin/studio/route")
  const response = await POST(new Request("https://example.com/api/admin/studio", {
    method: "POST", headers: { origin: "https://elsewhere.test", "content-type": "application/json" },
    body: JSON.stringify({ action: "enable" })
  }))
  assert.equal(response.status, 403)
})

test("private notification queue deduplicates, leases, retries and honors admin removal and digest settings", async () => {
  const db = new PGlite()
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key, email text);
      create table public.admin_users(email text);
      create table public.beats(is_published boolean);
      create table public.orders(email text, total numeric, status text, paystack_reference text, created_at timestamptz default now());
      insert into public.beats values (true),(false);
      insert into public.orders(email,total,status,paystack_reference) values
        ('artist@example.com',1000,'paid','a'),('Artist@example.com',2000,'paid','b'),
        ('two@example.com',1000,'paid','TEST_demo'),('two@example.com',1000,'pending','c');
      insert into auth.users values ('10000000-0000-4000-8000-000000000001','admin@example.com');
      insert into admin_users values ('admin@example.com');
    `)
    const migration = await readFile(new URL("../supabase/migrations/202611160004_studio_push.sql", import.meta.url), "utf8")
    await db.exec(migration)
    await db.exec(migration)
    assert.deepEqual((await db.query("select studio_overview() as result")).rows,
      [{ result: { revenue: 3000, orders: 2, customers: 1, published: 1 } }])
    assert.deepEqual((await db.query("select buyer from studio_customers(0)")).rows, [{ buyer: "artist@example.com" }])
    assert.equal((await db.query("select * from studio_customers(1)")).rows.length, 0)
    await db.exec(`
      insert into studio_devices (user_id, endpoint, p256dh, auth_key)
        select id,'endpoint','dummy','dummy' from auth.users;
      insert into studio_alerts(event_key, kind, title, body) values
        ('sale:1','sale','New sale','Beat'), ('sale:1','sale','New sale','Beat'), ('daily:1','daily','Today','One sale')
        on conflict do nothing;
    `)
    const claim = async () => (await db.query("select * from claim_studio_push()")).rows.length
    assert.equal(await claim(), 1)
    assert.equal(await claim(), 0)
    await db.exec("update studio_deliveries set retry_at=now()")
    assert.equal(await claim(), 1)
    await db.exec("update studio_deliveries set sent_at=now(),retry_at=now()")
    assert.equal(await claim(), 0)
    await db.exec("update studio_devices set daily=true; insert into studio_alerts(event_key,kind,title,body) values ('daily:2','daily','Today','Two sales')")
    assert.equal(await claim(), 1)
    const inbox = await readFile(new URL("../supabase/migrations/202611160005_studio_inbox.sql", import.meta.url), "utf8")
    await db.exec(inbox)
    await db.exec(inbox)
    await db.exec(`
      set role service_role;
      insert into studio_messages(name,email,message) values ('Artist','artist@example.com','Private question here');
      update studio_messages set read_at=now() where read_at is null;
      insert into studio_replies(id,message_id,body) select gen_random_uuid(),id,'Hello' from studio_messages;
      update studio_replies set sent_at=now() where sent_at is null;
    `)
    assert.deepEqual((await db.query(`
      select kind, title, body, m.preview from claim_studio_notifications() q
      join studio_messages m on m.id = q.alert_id`)).rows,
      [{ kind:"message", title:"New store message", body:"Open Inbox to read and reply", preview:"Private question here" }])
    assert.equal(await claim(), 0)
    await db.exec("reset role")
    await db.exec("delete from admin_users; update studio_deliveries set retry_at=now()")
    assert.equal(await claim(), 0)
    await db.exec("set role authenticated")
    await assert.rejects(db.query("select * from studio_customers(0)"), /permission denied/)
    await assert.rejects(claim(), /permission denied/)
    await assert.rejects(db.query("select * from studio_devices"), /permission denied/)
    await assert.rejects(db.query("select * from studio_messages"), /permission denied/)
    await assert.rejects(db.query("select * from studio_replies"), /permission denied/)
    await assert.rejects(db.query("select * from claim_studio_notifications()"), /permission denied/)
    await db.exec("set role anon")
    await assert.rejects(db.query("select * from studio_messages"), /permission denied/)
    await assert.rejects(db.query("select * from studio_replies"), /permission denied/)
    await assert.rejects(db.query("select studio_overview()"), /permission denied/)
    await assert.rejects(db.query("select * from studio_alerts"), /permission denied/)
  } finally { await db.close() }
})
