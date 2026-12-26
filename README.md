# Senior Man KP Beat Store

Next.js on Cloudflare Workers with Neon PostgreSQL, private R2 storage, Paystack and Resend. [Studio Manager](docs/studio-manager.md) provides the mobile dashboard, inbox and push notifications.

## Development and deployment

Use Node 22.13 or newer, run `npm ci` and `npm run dev`. Keep development settings in ignored environment files and use a separate test database and bucket. See [Cloudflare deployment](docs/cloudflare.md) for configuration, verification and rollback. A Git push alone does not release the Worker.

- Configure `KP_DATABASE_URL` with the restricted Worker login, `KP_GUEST_SIGNING_KEY` with a dedicated random secret, and `NEXT_PUBLIC_SITE_URL` with the public origin.
- Set `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL` and `CRON_SECRET`. Optional recipients include `CONTACT_TO_EMAIL`, `ADMIN_NOTIFICATION_EMAIL` and `STUDIO_REPLY_TO_EMAIL`.
- Set `R2_ENDPOINT`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`. Keep the bucket private. Public covers and MP3 previews use unique filenames and a 30-day cache. Paid files require a verified entitlement.
- Keep the existing `STUDIO_VAPID_PUBLIC_KEY` and `STUDIO_VAPID_PRIVATE_KEY` pair across deployments so installed phones can keep receiving alerts. Only the public half is shared with subscribing browsers.

## Database and access

The store uses PostgreSQL directly. `scripts/postgres/bootstrap.mjs` builds the schema for an empty database, reusing reviewed SQL from the historical migrations. Use the database owner for setup only, with a separate `kp_store_app` role and a restricted login that inherits its permissions. Never apply the bootstrap to the live store. Run `scripts/postgres/check.sql` only on an isolated restore.

Administrators sign in with a one-time email code on the requesting device. Customers browse as guests and supply email at checkout. Old signed guest cookies can be verified locally and reissued under the new signing key. The checkout quote lasts 30 minutes. Callback and webhook share atomic fulfillment. Refund controls record a refund already completed in Paystack.

Receipts are queued and attempted immediately. Scheduled retries require explicit enablement. Leave abandoned-cart messages disabled. The original [security audit](SECURITY_AUDIT.md) documents the earlier architecture.

## Public routes

- `/` is the curtain entrance; continue opens `/beatstore`
- `/beatstore` is the Beat Store homepage with the original blended hero
- `/beatstore/beats` is Discover beats, including search and genre filters
- `/beatstore/[slug]` is an individual beat, for example `/beatstore/after-hours`
- `/shop` is reserved for the future marketplace and is not implemented yet

Old `/store`, `/beat/[slug]` and `/store/beat/[slug]` links redirect to their current equivalents, preserving query parameters. Checkout and download routes remain unchanged. The navbar logo returns to `/beatstore` through client navigation, keeping the shared audio player mounted. Public catalog pages use `/api/beats`; anonymous direct database reads are deliberately restricted.

Admin WAV and stems filenames are normalized into unique storage keys, so punctuation and accented filenames do not fail signing. Offline tests verify authorization, path validation, and signing with fake credentials. These tests do not replace a real upload through the admin UI and provider CORS configuration.

## Validation

- npm test — offline security tests, including an isolated PostgreSQL migration test; no real provider requests or customer messages.
- npm run typecheck — TypeScript validation.
- npm run build — production build.
- npm run lint — full repository lint (known existing cleanup items are recorded in the audit).
- npm audit --omit=dev — production dependency advisories.

Run `node scripts/security-preflight.mjs` with the restricted database connection for read-only permission checks. Use `node scripts/cache-public-media.mjs` to verify public media headers. Test payment, email, device alerts and uploads separately with approved test data.
