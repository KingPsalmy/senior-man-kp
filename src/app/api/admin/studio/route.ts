import { adminUser, endLogin } from "@/lib/admin-auth"
import { studioInbox } from "@/lib/studio-inbox"
import { serviceClient } from "@/lib/admin"
import { requireSameOrigin } from "@/lib/guest-session"
import { rateLimit } from "@/lib/rate-limit"
import { errorResponse, isUuid, readJson, RequestError } from "@/lib/security"
import { parseDevice, pushKey, sendStudioPush } from "@/lib/studio-push"

const unavailable = () => new RequestError("Studio alerts are temporarily unavailable", 503)

export async function POST(req: Request) {
  try {
    requireSameOrigin(req)
    const body = await readJson(req)
    const user = await adminUser(req)
    if (!user) throw new RequestError("Sign in to Studio Manager", 401)
    const db = serviceClient()
    const ok = () => Response.json({ success: true })
    if (body.action === "inbox") return await studioInbox(req, db, body)
    if (body.action === "browse") {
      const offset = body.offset ?? 0
      if (typeof offset !== "number" || !Number.isSafeInteger(offset) || offset < 0 || offset > 1000000)
        throw new RequestError("Invalid page")
      const end = offset + 20
      if (body.view === "overview") {
        const { data, error } = await db.rpc("studio_overview")
        if (error) throw unavailable()
        return Response.json({ stats: data })
      }
      if (body.view === "customers") {
        const { data, error } = await db.rpc("studio_customers", { page_offset: offset })
        if (error) throw unavailable()
        return Response.json({ rows: data.slice(0, 20), more: data.length > 20 })
      }
      if (body.view === "library") {
        const { data, error } = await db.from("beats").select("title,genre,bpm,is_published,is_exclusive_sold,created_at")
          .order("created_at", { ascending: false }).order("id").range(offset, end)
        if (error) throw unavailable()
        return Response.json({ rows: data.slice(0, 20), more: data.length > 20 })
      }
      if (body.view === "sold") {
        const { data, error } = await db.from("purchases").select("license_type,amount_paid,created_at,beats(title)")
          .eq("payment_status", "success").not("paystack_reference", "like", "TEST\\_%")
          .order("created_at", { ascending: false }).order("id").range(offset, end)
        if (error) throw unavailable()
        return Response.json({ rows: data.slice(0, 20), more: data.length > 20 })
      }
      if (body.view === "purchases" || body.view === "sale") {
        const query = db.from("orders").select("id,total,items,created_at,email,discount")
          .eq("status", "paid").not("paystack_reference", "like", "TEST\\_%")
        if (body.view === "sale") {
          if (!isUuid(body.order)) throw new RequestError("Invalid order")
          query.eq("id", body.order)
        }
        const { data, error } = await query.order("created_at", { ascending: false }).order("id").range(offset, end)
        if (error) throw unavailable()
        return Response.json({ rows: data.slice(0, 20).map(row => ({
          id: row.id, total: row.total, created_at: row.created_at, discount: row.discount,
          email: body.view === "sale" ? row.email : undefined,
          items: Array.isArray(row.items) ? row.items.map(item => ({ title: item.title, license_type: item.license_type })) : [],
        })), more: data.length > 20 })
      }
      throw new RequestError("Unknown view")
    }
    if (body.action === "logout" || body.action === "disconnectAll") {
      const deletion = db.from("studio_devices").delete().eq("user_id", user.id)
      if (body.action === "disconnectAll") await deletion
      else {
        if (typeof body.endpoint === "string") await deletion.eq("endpoint", body.endpoint)
        return await endLogin(req, user, false)
      }
      return ok()
    }
    if (body.action === "summary") {
      const [recent, alerts, device, unread] = await Promise.all([
        db.from("orders").select("id,total,items,created_at").eq("status", "paid")
          .not("paystack_reference", "like", "TEST\\_%").order("created_at", { ascending: false }).limit(10),
        db.from("studio_alerts").select("id,kind,title,body,created_at,order_id").order("created_at", { ascending: false }).limit(30),
        typeof body.endpoint === "string" ? db.from("studio_devices").select("daily").eq("user_id", user.id)
          .eq("endpoint", body.endpoint).maybeSingle() : null,
        db.from("studio_messages").select("id", { count: "exact", head: true }).is("read_at", null),
      ])
      if (recent.error) throw new RequestError("Could not load recent orders", 503)
      const orders = recent.data.map(row => ({
        id: row.id, total: row.total, created_at: row.created_at,
        items: Array.isArray(row.items) ? row.items.map(item => ({ title: item.title, license_type: item.license_type })) : [],
      }))
      return Response.json({ orders, unread: unread.count, alerts: alerts.data || [], key: pushKey(), ready: !alerts.error && !device?.error,
        enabled: !!device?.data, daily: !!device?.data?.daily })
    }
    if (body.action === "disable") {
      if (typeof body.endpoint !== "string") throw new RequestError("Missing device")
      const result = await db.from("studio_devices").delete().eq("endpoint", body.endpoint).eq("user_id", user.id)
      if (result.error) throw unavailable()
      return ok()
    }
    if (!pushKey()) throw new RequestError("Configure the Studio push keys first", 503)
    if (body.action === "enable") {
      await rateLimit(req, "studio-device", 20)
      const device = parseDevice(body.subscription)
      const result = await db.from("studio_devices").upsert({ ...device, user_id: user.id, daily: body.daily === true },
        { onConflict: "endpoint" })
      if (result.error) throw unavailable()
      return ok()
    }
    if (body.action === "test") {
      await rateLimit(req, "studio-test", 6)
      if (typeof body.endpoint !== "string") throw new RequestError("Missing device")
      const { data } = await db.from("studio_devices").select("endpoint,p256dh,auth_key")
        .eq("endpoint", body.endpoint).eq("user_id", user.id).maybeSingle()
      if (!data) throw new RequestError("Turn on alerts on this device first")
      try {
        await sendStudioPush({ endpoint: data.endpoint, p256dh: data.p256dh, auth_key: data.auth_key }, { id: "test", title: "Studio Manager", body: "Test received · Notifications are ready" })
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode
        if (status === 404 || status === 410)
          throw new RequestError("This subscription expired. Turn alerts off, then enable them again", 410)
        if (status === 401 || status === 403)
          throw new RequestError("The push service rejected Studio’s sender credentials. Check the Studio push keys", 502)
        if (status === 429)
          throw new RequestError("The push service is busy. Wait a few minutes before testing again", 429)
        throw new RequestError("Studio couldn't send the test. Leave alerts on and try again later", 502)
      }
      return ok()
    }
    throw new RequestError("Unknown studio action")
  } catch (error) { return errorResponse(error) }
}
