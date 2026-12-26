import { errorResponse, readJson, isUuid, RequestError } from "@/lib/security"
import { rateLimit } from "@/lib/rate-limit"
import { notifyStudio } from "@/lib/studio-push"
import { NextRequest, NextResponse } from "next/server"
import { serviceClient } from "@/lib/admin"
import { resend } from "@/lib/resend"
import { upgradeRequestNotificationEmail } from "@/lib/emails/upgrade-request-notification"

const LICENSE_PRICES: Record<string, number> = {
  basic: 30000,
  premium: 70000,
  unlimited: 120000,
  exclusive: 180000,
}

export async function POST(req: NextRequest) {
  try {
    const { purchase_id, download_token } = await readJson(req)
    if (!isUuid(purchase_id) || !isUuid(download_token)) throw new RequestError("Invalid purchase credentials", 401)
    await rateLimit(req, "upgrade", 5)

    if (!purchase_id) {
      return NextResponse.json({ error: "Missing purchase_id" }, { status: 400 })
    }

    // Look up the purchase — this gives us beat_id, customer_email, and license_type
    const { data: purchase, error: purchaseError } = await serviceClient()
      .from("purchases")
      .select("*, beats(title, is_exclusive_sold)")
      .eq("id", purchase_id)
      .eq("download_token", download_token)
      .eq("payment_status", "success")
      .single()

    if (purchaseError || !purchase) {
      return NextResponse.json({ error: "Purchase not found" }, { status: 404 })
    }

    if (purchase.download_expires_at && (!Number.isFinite(Date.parse(purchase.download_expires_at)) || Date.parse(purchase.download_expires_at) <= Date.now())) throw new RequestError("Download link has expired", 410)

    const { beat_id, customer_email, license_type: current_license_type, beats: beat } = purchase

    if (current_license_type === "exclusive") {
      return NextResponse.json({ error: "This is already an exclusive license" }, { status: 400 })
    }

    if (beat?.is_exclusive_sold) {
      return NextResponse.json({ error: "This beat has already been sold exclusively" }, { status: 400 })
    }

    // Check for an existing pending request to avoid duplicates
    const { data: existingRequest } = await serviceClient()
      .from("upgrade_requests")
      .select("id")
      .eq("beat_id", beat_id)
      .eq("customer_email", customer_email)
      .eq("status", "pending")
      .maybeSingle()

    if (existingRequest) {
      return NextResponse.json({ error: "You already have a pending request for this beat" }, { status: 400 })
    }

    const priceDifference = LICENSE_PRICES.exclusive - LICENSE_PRICES[current_license_type]

    const { error: insertError } = await serviceClient().from("upgrade_requests").insert({
      beat_id,
      customer_email,
      current_license_type,
      price_difference: priceDifference,
      status: "pending",
    })

    if (insertError) {
      console.error("[upgrade request insert error]", insertError)
      return NextResponse.json({ error: "Failed to save request" }, { status: 500 })
    }

    try {
      const { subject, html } = upgradeRequestNotificationEmail({
        beatTitle: beat?.title ?? "your beat",
        customerEmail: customer_email,
        currentLicenseType: current_license_type,
        priceDifference,
      })

      await resend.emails.send({
        from: `Senior Man KP <${process.env.RESEND_FROM_EMAIL}>`,
        to: process.env.ADMIN_NOTIFICATION_EMAIL!,
        subject,
        html,
      })
    } catch (emailErr) {
      console.error("[upgrade request notification email error]", emailErr)
    }

    notifyStudio({ event_key: "upgrade:" + crypto.randomUUID(), kind: "upgrade",
      title: "Exclusive upgrade requested", body: String(beat?.title || "Check your upgrade email").slice(0, 120) })
    return NextResponse.json({ success: true, priceDifference })
  } catch (err) {
    console.error("[request-upgrade error]", err)
    return errorResponse(err)
  }
}
