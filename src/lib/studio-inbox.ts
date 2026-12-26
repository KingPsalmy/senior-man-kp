import { Resend } from "resend"
import { serviceClient } from "./admin"
import { rateLimit } from "./rate-limit"
import { isUuid, RequestError } from "./security"

type Database = ReturnType<typeof serviceClient>
type Enquiry = { name: string; email: string; message: string }
const unavailable = () => new RequestError("Inbox unavailable. Check the Studio setup or try again", 503)
const messageColumns = "id,name,email,message,created_at,read_at"
const replyColumns = "id,body,created_at,sent_at"

// One mailbox only, never a list, a display name or an email header.
export function isMailbox(value: string) {
  return value.length <= 254 && !/[\s<>(),;:"\\\[\]]/.test(value) &&
    !Array.from(value).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127) &&
    /^[^@]+@[^@]+\.[^@]+$/.test(value)
}

export function studioFrom() {
  const sender = process.env.RESEND_FROM_EMAIL || "noreply@seniormankp.com"
  if (!isMailbox(sender)) throw new RequestError("Check the Studio sender address", 503)
  return "Senior Man KP - Studio <" + sender + ">"
}

export async function saveEnquiry(enquiry: Enquiry) {
  const { error } = await serviceClient().from("studio_messages").insert(enquiry)
  if (error) throw unavailable()
}

// Called only after the Studio endpoint verifies the session and administrator role.
export async function studioInbox(req: Request, db: Database, input: Record<string, unknown>) {
  if (input.operation === "list") {
    const offset = input.offset ?? 0
    if (typeof offset !== "number" || !Number.isSafeInteger(offset) || offset < 0 || offset > 1000000)
      throw new RequestError("Invalid page")
    const { data, error } = await db.from("studio_messages")
      .select("id,name,email,preview,created_at,read_at")
      .order("created_at", { ascending: false }).order("id").range(offset, offset + 20)
    if (error) throw unavailable()
    return Response.json({ rows: data.slice(0, 20), more: data.length > 20 })
  }

  if (!isUuid(input.id) || (input.operation !== "open" && input.operation !== "reply"))
    throw new RequestError("Invalid message")
  const { data: message, error } = await db.from("studio_messages").select(messageColumns)
    .eq("id", input.id).maybeSingle()
  if (error) throw unavailable()
  if (!message) throw new RequestError("Message no longer available", 404)

  if (input.operation === "open") {
    const replies = await db.from("studio_replies").select(replyColumns)
      .eq("message_id", message.id).order("created_at")
    if (replies.error) throw unavailable()
    if (!message.read_at) {
      const mark = await db.from("studio_messages").update({ read_at: new Date().toISOString() })
        .eq("id", message.id).is("read_at", null)
      if (mark.error) throw unavailable()
    }
    return Response.json({ message, replies: replies.data })
  }

  const body = typeof input.body === "string" ? input.body.trim() : ""
  if (!isUuid(input.replyId) || !body || body.length > 5000 || body.includes("\0"))
    throw new RequestError("Enter a reply of up to 5,000 characters")
  if (!isMailbox(message.email)) throw new RequestError("The original email address is invalid")
  const replyTo = process.env.STUDIO_REPLY_TO_EMAIL || "contact@seniormankp.com"
  if (!process.env.RESEND_API_KEY || !isMailbox(replyTo))
    throw new RequestError("Check the Studio mail settings", 503)
  const from = studioFrom()
  await rateLimit(req, "studio-reply", 30)

  // Reserve one ID before sending. A lost response can be retried with the exact same payload.
  const id = input.replyId
  const insert = await db.from("studio_replies").insert({ id, message_id: message.id, body })
  if (insert.error && insert.error.code !== "23505") throw unavailable()
  const saved = await db.from("studio_replies").select(replyColumns)
    .eq("id", id).eq("message_id", message.id).maybeSingle()
  if (saved.error) throw unavailable()
  if (!saved.data || saved.data.body !== body) throw new RequestError("Reply has changed. Reopen this message", 409)
  if (saved.data.sent_at) return Response.json({ reply: saved.data })
  // Resend retains idempotency keys for 24 hours. Never retry outside that window.
  if (Date.now() - Date.parse(saved.data.created_at) > 23 * 3600000)
    throw new RequestError("Check delivery in Resend before writing a new reply", 409)

  try {
    const result = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from, replyTo, to: message.email,
      subject: "Re: Your message to Senior Man KP",
      text: body,
    }, { idempotencyKey: "studio-reply/" + id })
    if (result.error || !result.data?.id) throw new Error()
  } catch {
    throw new RequestError("Sending unconfirmed. Retry this reply to check again", 502)
  }

  const sent = await db.from("studio_replies").update({ sent_at: new Date().toISOString() })
    .eq("id", id).select(replyColumns).single()
  if (sent.error) throw new RequestError("Email accepted. Retry to update the sent history", 503)
  return Response.json({ reply: sent.data })
}
