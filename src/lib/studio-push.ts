import * as webpush from "web-push"
import { after } from "next/server"
import { serviceClient } from "./admin"
import { RequestError } from "./security"

type Device = { endpoint: string; p256dh: string; auth_key: string }
type Alert = { event_key: string; kind: string; title: string; body: string; order_id?: string }
type Job = Device & { kind: string; alert_id: string; device_id: string; title: string; body: string; order_id?: string }

export function pushKey() {
  return process.env.STUDIO_VAPID_PRIVATE_KEY && process.env.STUDIO_VAPID_PUBLIC_KEY || ""
}

export function parseDevice(value: unknown): Device {
  const input = value as { endpoint?: string; keys?: { p256dh?: string; auth?: string } }
  const endpoint = input?.endpoint
  const p256dh = input?.keys?.p256dh
  const auth = input?.keys?.auth
  const invalid = new RequestError("Invalid browser subscription")
  if (typeof endpoint !== "string" || endpoint.length > 2048) throw invalid
  let url: URL
  try { url = new URL(endpoint) } catch { throw invalid }
  // The subscription is browser supplied. Never let it target an arbitrary server.
  const hosts = ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com", "wns2-bl2p.notify.windows.com"]
  if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash ||
      !(hosts.includes(url.hostname) || url.hostname.endsWith(".notify.windows.com")) ||
      url.pathname.length < 2 || typeof p256dh !== "string" || typeof auth !== "string" ||
      !/^[A-Za-z0-9_-]{87}$/.test(p256dh) || Buffer.from(p256dh, "base64url")[0] !== 4 ||
      !/^[A-Za-z0-9_-]{22}$/.test(auth)) throw invalid
  return { endpoint: url.href, p256dh, auth_key: auth }
}

export async function sendStudioPush(device: Device, message: { title: string; body: string; id: string; order?: string; messageId?: string }) {
  const safe = parseDevice({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth_key } })
  const push = webpush.generateRequestDetails({
    endpoint: safe.endpoint, keys: { p256dh: safe.p256dh, auth: safe.auth_key },
  }, JSON.stringify(message), {
    TTL: 3600, urgency: "high",
    vapidDetails: {
      subject: "mailto:contact@seniormankp.com", publicKey: pushKey(),
      privateKey: process.env.STUDIO_VAPID_PRIVATE_KEY!,
    },
  })
  // Use the Workers fetch transport, retaining web-push's standard encryption and VAPID signing.
  const response = await fetch(push.endpoint, {
    method: push.method, headers: push.headers, body: new Uint8Array(push.body),
    redirect: "error", signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) throw Object.assign(new Error("Push rejected"), { statusCode: response.status })
}

export async function flushStudioPush() {
  if (!pushKey()) return
  const db = serviceClient()
  const { data, error } = await db.rpc("claim_studio_notifications")
  if (error) throw new Error("Studio delivery queue unavailable")
  await Promise.all((data ?? []).map(async (job: Job) => {
    try {
      await sendStudioPush(job, { title: job.title, body: job.body, id: job.alert_id, order: job.order_id,
        messageId: job.kind === "message" ? job.alert_id : undefined })
      const result = await db.from("studio_deliveries").update({ sent_at: new Date().toISOString() })
        .eq("alert_id", job.alert_id).eq("device_id", job.device_id)
      if (result.error) console.error("Studio delivery confirmation unavailable")
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) {
        await db.from("studio_devices").delete().eq("id", job.device_id).eq("endpoint", job.endpoint)
      } else console.error("Studio alert queued for retry")
    }
  }))
}

export async function publishAlert(alert: Alert) {
  const { error } = await serviceClient().from("studio_alerts")
    .upsert(alert, { onConflict: "event_key", ignoreDuplicates: true })
  if (error) throw new Error("Studio alert storage unavailable")
  await flushStudioPush()
}

// An alert must never delay or change a purchase, receipt or enquiry response.
export function studioAfter(task: () => Promise<void>) {
  if (!pushKey()) return
  try {
    after(async () => {
      try { await task() } catch { console.error("Studio alert service unavailable") }
    })
  } catch { console.error("Studio background scheduling unavailable") }
}

export function notifyStudio(alert: Alert) {
  studioAfter(() => publishAlert(alert))
}

export async function reportSale(reference: string) {
  if (reference.startsWith("TEST_")) return
  const { data, error } = await serviceClient().from("orders")
    .select("id,total,items").eq("status", "paid").eq("paystack_reference", reference).maybeSingle()
  if (error || !data) throw new Error("Paid order unavailable")
  const items = data.items as { beat_id?: string; title: string; license_type: string }[]
  const exclusive = items.some(item => item.license_type === "exclusive")
  const ids = items.flatMap(item => item.beat_id ? [item.beat_id] : [])
  let saved = false
  if (ids.length) {
    // An optional favorites lookup must never block the sale alert.
    try {
      const match = await serviceClient().from("favorites").select("beat_id").in("beat_id", ids).limit(1)
      saved = !!match.data?.length
    } catch { /* Keep the sale details even if favorites are temporarily unavailable. */ }
  }
  const tiers = Array.from(new Set(items.map(item => item.license_type)))
  const label = items.length === 1 ? items[0].title.slice(0, 80) + " · " + items[0].license_type
    : items.length + " licenses · " + tiers.join(", ")
  await publishAlert({
    event_key: "sale:" + reference, kind: "sale", order_id: String(data.id),
    title: (exclusive ? "Exclusive license sold" : "New beat sale") + (saved ? " · Favorited" : ""),
    body: label.slice(0, 120) + " · ₦" + Number(data.total).toLocaleString("en-NG"),
  })
}

export async function studioMaintenance() {
  const db = serviceClient()
  // Lagos stays at UTC+1 throughout the year.
  const yesterday = new Date(Date.now() + 3600000 - 86400000)
  const day = yesterday.toISOString().slice(0, 10)
  const start = day + "T00:00:00+01:00"
  const end = new Date(Date.parse(start) + 86400000).toISOString()
  const { data: daily } = await db.from("studio_devices").select("id").eq("daily", true).limit(1)
  if (daily?.length) {
    let count = 0, total = 0
    for (;;) {
      const { data, error } = await db.from("orders").select("total")
        .eq("status", "paid").not("paystack_reference", "like", "TEST\\_%")
        .gte("created_at", start).lt("created_at", end)
        .order("id").range(count, count + 499)
      if (error) { console.error("Studio sales summary unavailable"); break }
      count += data.length
      total += data.reduce((sum, row) => sum + Number(row.total), 0)
      if (data.length < 500) {
        await publishAlert({ event_key: "daily:" + day, kind: "daily", title: "Sales · " + day,
          body: count + (count === 1 ? " paid order" : " paid orders") + " · ₦" + total.toLocaleString("en-NG") })
        break
      }
    }
  }
  await flushStudioPush()
  await db.from("studio_alerts").delete().lt("created_at", new Date(Date.now() - 30 * 86400000).toISOString())
}
