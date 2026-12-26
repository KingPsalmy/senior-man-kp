import Navbar from "@/components/layout/Navbar"
import { pageMetadata } from "@/lib/site-metadata"

export const metadata = pageMetadata("Privacy Policy", "How the Beat Store handles checkout details, guest carts, payments and download access", "/beatstore/privacy")

export default function PrivacyPage() {
  return (
    <main
      className="legacy-page prose-page"
      style={{
        backgroundColor: "var(--bg-void)",
        minHeight: "100vh",
        paddingBottom: "100px",
      }}
    >
      <Navbar />

      <section style={{ padding: "120px 48px 60px" }}>
        <div style={{ maxWidth: "760px", margin: "0 auto" }}>
          <span
            style={{
              color: "var(--gold)",
              fontSize: "0.65rem",
              fontFamily: "var(--font-mono)",
              letterSpacing: "0.3em",
              textTransform: "uppercase",
            }}
          >
            Legal
          </span>
          <h1
            style={{
              color: "var(--text-primary)",
              fontSize: "clamp(2rem, 4vw, 3rem)",
              fontWeight: 800,
              fontFamily: "var(--font-ui)",
              letterSpacing: "-0.03em",
              marginTop: "10px",
              marginBottom: "8px",
            }}
          >
            Privacy Policy
          </h1>
          <p
            style={{
              color: "var(--text-muted)",
              fontSize: "0.78rem",
              fontFamily: "var(--font-mono)",
              marginBottom: "48px",
            }}
          >
            Last updated: 26 December 2026
          </p>

          {[
            {
              title: "Information We Collect",
              body: "At checkout we collect your legal name, artist name and email address for your purchase and license We keep order details, selected beats and licenses, payment references and payment status When you contact us, we keep your name, email address, message and our replies in a private inbox and use email to respond We also process your cart, favorites and technical information used to secure requests You do not need a customer account or password Paystack processes payment details; we do not store your card number",
            },
            {
              title: "KP Bot",
              body: "KP Bot sends your question and up to three recent exchanges to Cloudflare Workers AI to answer questions about the store. We keep the conversation in the open page and use a separate rate limit to prevent abuse. Do not share payment details, private download links or codes in chat. Use Contact KP for personal support.",
            },
            {
              title: "How We Use Your Information",
              body: "We use these details to process payments, issue licenses, deliver receipts and download access, recover purchases and respond to support requests Checkout details may be saved before payment so an incomplete checkout can be followed up by email We may send service messages about purchases, license upgrades or a previously licensed beat being sold exclusively We do not sell or rent your personal information for marketing",
            },
            {
              title: "Cookies & Local Storage",
              body: "An essential signed guest cookie links your browser to your cart and favorites Local browser storage remembers listening history Clearing browser data may remove that browsing continuity but does not cancel completed purchases Payment providers may use their own cookies under their privacy policies",
            },
            {
              title: "Payment Processing",
              body: "Paystack processes payments and returns transaction information needed to verify your order We use hosting, database, file storage and email providers, including Neon, Cloudflare and Resend, to operate the store Google Fonts supplies fonts These providers may process relevant information outside your country Their own privacy policies apply to their services",
            },
            {
              title: "Data Retention",
              body: "We retain order and license records to provide purchase access, handle support and meet accounting or legal requirements Other data is retained as needed for the service and security You may request access, correction or deletion by emailing contact@seniormankp.com We may need to verify your request and retain records that are still required for those purposes",
            },
            {
              title: "Contact",
              body: "For privacy-related questions, contact: contact@seniormankp.com",
            },
          ].map((section) => (
            <div key={section.title} style={{ marginBottom: "40px" }}>
              <h2
                style={{
                  color: "var(--text-primary)",
                  fontSize: "1rem",
                  fontWeight: 700,
                  fontFamily: "var(--font-ui)",
                  marginBottom: "12px",
                }}
              >
                {section.title}
              </h2>
              <p
                style={{
                  color: "var(--text-muted)",
                  fontSize: "0.85rem",
                  fontFamily: "var(--font-ui)",
                  lineHeight: 1.9,
                }}
              >
                {section.body}
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}
