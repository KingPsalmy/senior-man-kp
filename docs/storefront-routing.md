# Storefront URLs

The entrance stays at `/`. All customer-facing store pages live under `/beatstore`,
including contact, licensing, cart, checkout, success, download, my-downloads,
favorites, FAQ, privacy and terms. The catalog stays at `/beatstore/beats` and
beat details at `/beatstore/[slug]`.

`next.config.ts` redirects the former root-level store URLs to their nested
equivalents. Next preserves query parameters so existing payment-return and
download-token links continue to work. Browsers retain an existing fragment when
the redirect target does not supply one, preserving older receipt-portal links.
New emails and navigation links use the nested paths directly.

Admin authentication remains at `/admin` and backend endpoints remain at `/api`.
No payment-provider webhook or Supabase authentication callback changes are needed.
`NEXT_PUBLIC_SITE_URL` remains the site origin, without `/beatstore` appended.
Store navigation/footer are scoped to the store; the shared audio player remains
mounted across public navigation to preserve playback.

The legacy `/contact`, `/privacy`, etc. redirects can be removed individually
when dedicated pages for the wider website are added at those paths. Keep the
old `/download`, `/my-downloads`, and `/success` routes redirecting while existing
customer emails or payment-return URLs depend on them.

Names in `src/lib/store-routes.ts` are reserved to prevent new beat slugs from
colliding with fixed store pages. Download and success pages retain private,
no-store caching at both the old and new paths.
