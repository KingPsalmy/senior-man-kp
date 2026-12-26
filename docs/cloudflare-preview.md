# Beat Store on Cloudflare Workers

This release serves the public storefront and existing admin dashboard on the `senior-man-kp` Worker. Use the Cloudflare account that owns seniormankp.com. Both www and the apex route to the Worker. Keep workers.dev and public preview URLs off. A Git push alone does not deploy the Worker.

## Build and deploy

1. Use Node 22.13 or newer and run `npm ci`. Provide the public build settings `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` through the build environment or the ignored local settings file. The production build enforces the canonical HTTPS URL and a live public payment key.
2. Keep private settings in the [Worker settings](https://developers.cloudflare.com/workers/configuration/secrets/). Preserve the current guest signing configuration, R2, Supabase, email and payment secrets. Never commit them.
3. Run `npm test`, `npm run cf:build` and `npm run cf:check`. The final step is a dry run. Use the dedicated build script for local environment isolation and Windows junction support.
4. Confirm the Cloudflare account with `npx wrangler whoami`, the existing Worker version and both routes. Use the store's named Wrangler profile if your machine has multiple accounts. Run `npx wrangler deploy --config wrangler.jsonc --no-autoconfig --keep-vars` only for a reviewed production release.
5. Check the entrance, www redirect, catalog, checkout, downloads and admin sign-in. Use the previous verified Worker version for rollback.

The 01:00 UTC receipt retry job requires `ENABLE_RECEIPT_RETRIES=true`. Review pending receipts before enabling it. Leave `ENABLE_CART_REMINDERS` unset. Both schedules default to off. Contact form forwarding and purchase receipts run independently of these scheduled jobs.

The legacy vercel.json disables new Git-triggered deployments. Confirm that no website records point to the old host before retiring its domain assignments. Keep email records intact.
