import { errorResponse, escapeHtml, readJson } from "@/lib/security"
import { rateLimit } from "@/lib/rate-limit"
import { flushStudioPush, notifyStudio, studioAfter } from "@/lib/studio-push"
import { isMailbox, saveEnquiry, studioFrom } from "@/lib/studio-inbox"
import { NextRequest, NextResponse } from "next/server"
import { Resend } from "resend"

async function forwardMessage(name: string, email: string, message: string) {
  // Created inside the handler so a missing key can't break the build
  const resend = new Resend(process.env.RESEND_API_KEY)

  const to = process.env.CONTACT_TO_EMAIL ?? "contact@seniormankp.com"
  const from = process.env.CONTACT_FROM_EMAIL || studioFrom()
  const safeName = escapeHtml(name)
  const safeEmail = escapeHtml(email)
  const safeMessage = escapeHtml(message).replace(/\n/g, "<br/>")

  const { data, error } = await resend.emails.send({
    from,
    to,
    replyTo: email, // hitting Reply in your inbox goes straight to the visitor
    subject: `New message from ${name.replace(/[\r\n]+/g, " ")} — Senior Man KP`,
    text: `From: ${name} <${email}>\n\n${message}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background: #0a0a0a; padding: 32px; border-radius: 8px;">
        <h2 style="color: #C9A84C; margin: 0 0 20px;">New message from the store</h2>
        <p style="color: #aaa; margin: 0 0 4px;"><strong style="color: #F5F0E8;">Name:</strong> ${safeName}</p>
        <p style="color: #aaa; margin: 0 0 20px;"><strong style="color: #F5F0E8;">Email:</strong> ${safeEmail}</p>
        <div style="background: #141414; border: 1px solid #C9A84C33; border-radius: 8px; padding: 18px; color: #F5F0E8; line-height: 1.7;">
          ${safeMessage}
        </div>
        <p style="color: #666; font-size: 12px; margin: 20px 0 0;">Reply to this email to respond directly to ${safeName}.</p>
      </div>
    `,
  })
  if (error || !data?.id) throw new Error("Mail forwarding failed")
}

export async function POST(req: NextRequest) {
  try {
    const body = await readJson(req)
    const name = String(body.name ?? "").trim()
    const email = String(body.email ?? "").trim()
    const message = String(body.message ?? "").trim()
    const website = String(body.website ?? "")

    // Honeypot filled in = a bot. Pretend it worked so it doesn't retry.
    if (website) return NextResponse.json({ success: true })

    if (!name || !email || !message || name.includes("\0") || message.includes("\0")) {
      return NextResponse.json({ error: "Please fill in all fields." }, { status: 400 })
    }
    if (name.length > 100 || email.length > 200 || message.length > 5000) {
      return NextResponse.json({ error: "One of the fields is too long." }, { status: 400 })
    }
    if (!isMailbox(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 })
    }
    if (message.length < 10) {
      return NextResponse.json({ error: "Your message is a bit short. Add a few more details." }, { status: 400 })
    }

    await rateLimit(req, "contact", 5)

    const [inbox, mail] = await Promise.allSettled([
      saveEnquiry({ name, email, message }),
      forwardMessage(name, email, message),
    ])
    if (inbox.status === "fulfilled") {
      studioAfter(flushStudioPush)
    } else {
      console.error("[contact] Studio inbox unavailable")
      if (mail.status === "fulfilled") {
        notifyStudio({ event_key: "contact:" + crypto.randomUUID(), kind: "contact",
          title: "New store message", body: "Check your email for this message" })
      }
    }
    if (mail.status === "rejected") {
      console.error("[contact] Email forwarding unavailable")
      if (inbox.status === "rejected") return NextResponse.json(
        { error: "We couldn't send your message right now. Please try again shortly." }, { status: 502 }
      )
    }
    return NextResponse.json({ success: true })
  } catch (err) {
    return errorResponse(err)
  }
}
