# Store review — 15–16 November 2026

This review covers the current local changes, read-only checks against the deployed store, and rendered Chromium browser tests. Local changes require deployment. It is not a security certification or a legal compliance opinion.

## Checklist and changes

| Priority | Result | Evidence / remaining work |
| --- | --- | --- |
| Bundle promotion | Implemented and checked | Buy two, get one free, in the same license tier. One lowest-priced eligible beat is free per three different beats. Mixed tiers do not combine. Home, FAQ, licensing, terms and cart use the same rule. License picker and cart prompt after two qualifying beats. |
| Legal and delivery content | Updated | Terms and Privacy dated 16 November 2026. All four license tiers included. Ownership language follows the displayed Exclusive agreement. Basic advertises WAV; other tiers advertise WAV and stems. Privacy describes actual checkout details, guest cookie, providers and incomplete-checkout follow-up. Stored license PDF wording still needs comparison with the published agreements. |
| Search visibility | Implemented and checked | Unique titles, descriptions, canonical URLs, Open Graph and Twitter metadata; sitemap and robots file. Catalog and individual beat details render public content in server HTML. Private cart/checkout/download/favorites pages use noindex. |
| Browser functionality | Substantially checked, not fully complete | Search, genre filtering, empty-search recovery, cart persistence/removal, tier changes, bundle totals, required checkout fields, audio preview and player behavior checked. A new completed payment, provider cancellation/error UI, and receipt arrival have not been exercised end to end. |
| Mobile duplicate progress bar | Fixed and checked | Expanded mobile controls show one seek slider; the thin strip returns when collapsed. Desktop controls remain present. |

No customer login requirement was introduced. Checkout still collects an email; receipt access and My downloads retain the existing email/reference flow. Admin stays outside the Beat Store route group.

## Functional evidence

- Rendered browser checks at phone widths including 320 and 390 pixels and a 1440-pixel desktop viewport. Checked cart/checkout widths did not overflow horizontally. This is viewport emulation, not physical-device testing or an old-Chrome compatibility certification.
- Three Basic beats: subtotal ₦90,000, savings ₦30,000, total ₦60,000. Changing one to Premium: total ₦130,000, no bundle discount; the remaining pair of Basic beats still earns a Basic reminder. Removing Premium recalculates to ₦60,000 for the two Basic beats.
- Cart items and license selections survived reload. Required checkout fields prevent payment initiation when empty. No real order or email was created by these browser checks.
- Audio previews, pause, seeking, shuffle and repeat controls, and playback continuity through navigation were exercised. Regression tests cover repeat off/all/one, shuffled cycles, manual skips, blocked autoplay and deliberate pause.
- Initial HTML for catalog and CLOSER contained actual beat names/content with scripts removed, correct distinct titles and canonicals, and no `wav_url` or `stems_url` fields. An unknown beat returned 404. Sitemap contains public beat URLs.
- Public cover cache check: first response MISS, second HIT; public preview responses HIT. Both advertise a 30-day cache lifetime. First-chunk timings on this connection were 1372/423 ms for the cover and 951/511 ms for the preview. These are ranged HTTP observations, not Lighthouse scores or full mobile page-load times.
- First two catalog/cart covers now load eagerly; remaining covers retain lazy loading. Existing image quality settings are preserved.

## Actual historical download checks

Performed only after explicit user approval, using existing historical test purchases. No new purchase, payment, email or database edit was made. Tokens and signed URLs were not printed or saved in this report.

| Historical tier | API | Included files | Signed access | Without signing |
| --- | --- | --- | --- | --- |
| Basic | 200, private/no-store | WAV + license PDF | 206 byte-range responses, RIFF and PDF signatures | 400, denied |
| Exclusive | 200, private/no-store | WAV + stems archive + license PDF | 206 byte-range responses | 400, denied |

These checks establish file access and initial file signatures, not complete WAV playback, archive extraction or PDF legal-content review. Premium and Unlimited historical fixtures were not available in the sampled test records. A fresh paid checkout and mailbox receipt remain unverified.

The Exclusive stems file had a RAR signature despite the old UI label saying ZIP. Existing deliveries are now labelled **Stems archive**, so legacy files are not misrepresented. New admin stems file inputs accept ZIP only, consistent with the existing upload signer; a client-side header check catches a renamed RAR before upload. This usability check is not a server-side malware scanner or a security boundary. An existing RAR must be repackaged and reuploaded as a real ZIP if native ZIP compatibility is desired; no existing paid files were modified.

## Security evidence and limits

- Anonymous Supabase reads of purchases, orders, admin users, guests, carts and favorites denied; private WAV/stems columns denied. Private functions were not exposed to the anonymous role in the checked API schema.
- Supabase covers/previews are public; WAVs/stems/licenses buckets are private. The sampled signed downloads deny unsigned access. Alternative R2 public-bucket endpoints and full hosting-account configuration were not audited.
- Admin dashboard redirects to login. Anonymous download without a token returns 400, disabled latest-orders endpoint returns 410, receipt cron returns 401, and `.env` / `.git/config` URLs return 404.
- HTTPS response headers include HSTS, nosniff, frame denial and no-referrer. CSP provides base/object/frame/form protection but does not yet enforce a restrictive script-src policy; further CSP hardening requires payment and Next.js compatibility testing.
- Checked GitHub default branch matched the local base commit. Scanned 603 reachable local-history text blobs and 35 production client files for configured private credentials and common credential patterns: no findings. This does not cover unreachable/deleted remote refs, Actions artifacts, external repositories or GitHub account settings.
- Updated the affected AWS XML dependency chain, removing the runtime fast-xml-parser advisory. The recorded audit has zero runtime findings, zero high/critical findings, and seven moderate findings in development-only minimatch / TypeScript ESLint dependencies. Compatible updates did not clear those remaining findings; no forced major downgrade or unreviewed override was applied.
- Paystack V1 was injecting a stylesheet blocked by the vendor's cross-origin policy on unrelated pages. Removed the global V1 script and added on-demand InlineJS V2 loading at checkout, with shared loading, timeout and retry behavior. Targeted loader tests pass. Earlier extension-like contentScript warnings were absent in the clean browser checks; no extension identity was asserted.
- Local CRON_SECRET was absent during inspection. Production cron configuration, provider MFA, account access, backup/restore readiness, and production receipt retry operation need owner verification.

## Validation

- Full automated suite: 46 tests passed before the final archive adjustment.
- After the archive adjustment: seven affected upload/download/access tests passed, including the new renamed-RAR test. Total suite now contains 47 tests.
- Production build including TypeScript passed; focused lint on new metadata/catalog/payment/discount helpers and tests passed.
- Whitespace check passed.

## Remaining release checks

1. Complete a controlled Paystack purchase through the deployed checkout (or a separately configured staging environment with provider test keys), verify the charged amount, webhook fulfillment and mailbox receipt. Do not switch production keys to test mode for this review.
2. Open the receipt link in another browser and confirm the full WAV, archive extraction and matching license PDF. Compare all four stored PDFs against the advertised terms; replace legacy RAR stems with real ZIPs where needed.
3. Verify production CRON_SECRET and receipt retry job, provider account access/MFA and a recoverable backup. Revisit development-only dependency advisories and restrictive CSP separately.

All findings above distinguish observed behavior from remaining unknowns. Do not describe the store as fully certified secure end to end on the basis of this review.
