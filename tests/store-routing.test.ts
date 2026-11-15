import test from "node:test"
import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import { getRedirectUrl, unstable_getResponseFromNextConfig } from "next/experimental/testing/server"
import nextConfig from "../next.config"
import { storePages, isStorePath, reservedBeatSlugs } from "../src/lib/store-routes"
import { downloadPortalPath } from "../src/lib/download-link"
import { beatInput } from "../src/lib/beat-input"
import { purchaseConfirmationEmail } from "../src/lib/emails/purchase-confirmation"
import { abandonedCartReminderEmail } from "../src/lib/emails/abandoned-cart-reminder"

test("legacy store URLs redirect with receipt tokens and payment parameters intact", async () => {
  for (const page of storePages) {
    const query = "?token=test-token&reference=SMKP%2Btest&email=buyer%2Bmusic%40example.com"
    const response = await unstable_getResponseFromNextConfig({ url: `https://example.com/${page}${query}`, nextConfig })
    assert.equal(response.status, 308)
    const target = new URL(getRedirectUrl(response)!)
    assert.equal(target.pathname, `/beatstore/${page}`)
    assert.equal(target.searchParams.get("token"), "test-token")
    assert.equal(target.searchParams.get("reference"), "SMKP+test")
    assert.equal(target.searchParams.get("email"), "buyer+music@example.com")
    assert.ok(existsSync(`src/app/(public)/beatstore/${page}/page.tsx`))
    assert.equal(existsSync(`src/app/(public)/${page}/page.tsx`), false)
  }
})

test("new storefront paths, entrance, admin and API endpoints do not loop or get remapped", async () => {
  for (const path of ["/", "/admin/login", "/admin/auth/callback", "/api/contact", "/api/paystack/webhook", "/api/download", "/beatstore", "/beatstore/after-hours", ...storePages.map(page => `/beatstore/${page}`)]) {
    const response = await unstable_getResponseFromNextConfig({ url: `https://example.com${path}`, nextConfig })
    assert.equal(getRedirectUrl(response), null, path)
  }
})

test("download and payment-return pages keep private no-store headers at both URLs", async () => {
  for (const path of ["/download", "/success", "/beatstore/download", "/beatstore/success", "/api/download"]) {
    const response = await unstable_getResponseFromNextConfig({ url: `https://example.com${path}`, nextConfig })
    assert.equal(response.headers.get("cache-control"), "private, no-store", path)
  }
})

test("new receipt links stay in the store and keep credentials in the URL fragment", () => {
  const url = new URL(downloadPortalPath("buyer+music@example.com", "SMKP+receipt"), "https://example.com")
  assert.equal(url.pathname, "/beatstore/my-downloads")
  assert.equal(url.search, "")
  const fragment = new URLSearchParams(url.hash.slice(1))
  assert.equal(fragment.get("email"), "buyer+music@example.com")
  assert.equal(fragment.get("reference"), "SMKP+receipt")
  const receipt = purchaseConfirmationEmail({ customerEmail: "buyer@example.com", beatTitle: "Test", licenseType: "basic", amountPaid: 30000, downloadToken: "test-token" })
  assert.ok(receipt.html.includes("/beatstore/download?token=test-token"))
  assert.ok(abandonedCartReminderEmail({ items: [], total: 0 }).html.includes("/beatstore/checkout"))
})

test("store chrome stays scoped and reserved page names cannot become beat slugs", () => {
  for (const path of ["/beatstore", "/beatstore/contact", "/beatstore/after-hours"]) assert.equal(isStorePath(path), true)
  for (const path of ["/", "/about", "/beatstore-other", "/admin"]) assert.equal(isStorePath(path), false)
  for (const slug of reservedBeatSlugs) assert.throws(() => beatInput({ slug }), /reserved/)
  assert.deepEqual(beatInput({ slug: "after-hours" }), { slug: "after-hours" })
})
