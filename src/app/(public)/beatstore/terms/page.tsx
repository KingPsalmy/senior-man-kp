import Navbar from "@/components/layout/Navbar"
import { pageMetadata } from "@/lib/site-metadata"

export const metadata = pageMetadata("Terms of Use", "Read the Beat Store terms covering four license tiers, bundle savings, delivery and refunds", "/beatstore/terms")

export default function TermsPage() {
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
            Terms of Use
          </h1>
          <p
            style={{
              color: "var(--text-muted)",
              fontSize: "0.78rem",
              fontFamily: "var(--font-mono)",
              marginBottom: "48px",
            }}
          >
            Last updated: 16 November 2026
          </p>

          {[
            {
              title: "1. Acceptance of Terms",
              body: "By accessing and using this website, you agree to be bound by these Terms of Use If you do not agree, please do not use this site",
            },
            {
              title: "2. License Purchases",
              body: "Purchases grant the rights specified in the Basic, Premium, Unlimited or Exclusive license agreement The agreement issued with your purchase defines your permitted use and limits Senior Man KP retains ownership of the underlying composition unless otherwise agreed in writing An Exclusive license grants exclusive commercial use as described in that agreement",
            },
            {
              title: "3. Non-Exclusive Licenses",
              body: "Basic, Premium and Unlimited licenses are non-exclusive The same beat may be licensed to multiple artists simultaneously Unlimited remains subject to the permitted uses and restrictions in its license agreement",
            },
            {
              title: "4. Exclusive Licenses",
              body: "After a verified Exclusive purchase, the beat is removed from sale No new licenses may be sold for that beat Previously issued Basic, Premium and Unlimited licenses remain valid under their original terms",
            },
            {
              title: "5. Credits",
              body: 'All releases using beats purchased from this platform must credit "Prod by Senior Man KP" in the song title, video description, or credits section',
            },
            {
              title: "6. Prohibited Uses",
              body: "You may not resell, sublicense or redistribute the standalone instrumental Basic, Premium and Unlimited licenses do not permit automated Content ID registration Exclusive registration must comply with its agreement and must not interfere with the legitimate rights of previous license holders",
            },
            {
              title: "7. Refund Policy",
              body: "All sales are final Due to the digital nature of music files, refunds are not offered once download links have been issued",
            },
            {
              title: "8. Bundle Offer",
              body: "Buy two beats and get one free in the same license tier Add three different beats with the same license to qualify The lowest-priced eligible beat is free for each complete group of three Mixed license tiers do not combine toward a bundle The cart and checkout show the savings before payment",
            },
            {
              title: "9. Delivery and Download Access",
              body: "Basic includes a WAV file Premium, Unlimited and Exclusive include WAV and stems MP3 files are not included No customer account is required Provide a working email address at checkout to receive your receipt and download access after payment verification Individual file links expire for security; return through your receipt link or enter your checkout email and payment reference in My downloads to get fresh file links Keep access to your receipt Contact support if a file, receipt or purchase access is unavailable",
            },
            {
              title: "10. Changes to Terms",
              body: "We reserve the right to update these terms at any time Continued use of the platform after changes constitutes acceptance of the new terms",
            },
            {
              title: "11. Contact",
              body: "For questions regarding these terms: contact@seniormankp.com",
            },
          ].map((section) => (
            <div key={section.title} style={{ marginBottom: "36px" }}>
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
