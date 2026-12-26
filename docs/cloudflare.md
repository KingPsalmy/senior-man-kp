# Beat Store on Cloudflare Workers

The Worker is `senior-man-kp` in the account managing seniormankp.com. Both the apex and www are attached directly as Worker custom domains. The apex redirects to https://www.seniormankp.com, keeping the path and query string. Neon PostgreSQL holds the data. R2 serves storage, Paystack processes purchases and Resend handles email.

## Prepare the build

Use Node 22.13 or newer and run `npm ci`. Use the ignored local file or build environment for the live public Paystack key. The production build fixes the site origin to HTTPS. Never put service credentials in a public variable. Keep runtime secrets in the Worker settings.

Run `npm test`, `npm run typecheck`, `npm run cf:build` and `npm run cf:check`. The last command is a Wrangler dry run. Use the repository build script. It handles Windows junctions and removes the generated copy of local environment settings from the Worker bundle. Never publish a raw OpenNext build from a directory containing private env files.

## KP Bot

The `AI` binding in `wrangler.jsonc` provides Workers AI on the Workers Free plan. No separate API key is required. Check [the shared daily allowance](https://developers.cloudflare.com/workers-ai/platform/pricing/) before any plan change. Usage above the allowance can incur charges on a paid plan. To run only the built-in answers, remove the binding and redeploy.

The assistant sends the latest question and up to three recent exchanges to the model. Requests are rate limited. The store guide in `src/lib/store-help.ts` also powers Browse all answers and works when AI is unavailable. Test both a follow-up question on the Worker and the guide locally without a binding.

## Release

- Preserve the [store settings](../README.md) and the same Studio notification keys. Confirm the restricted Neon connection with `node scripts/security-preflight.mjs`. See the [phone setup guide](studio-manager.md).
- Use the same verified Cloudflare account and confirm both custom domains in `wrangler.jsonc`. Keep workers.dev and public previews disabled. Keep the version ID for rollback.
- Only after approval, use `npx wrangler deploy --config wrangler.jsonc --keep-vars --no-autoconfig --profile kp-store` from the directory of the reviewed build. Git pushes alone do not publish this Worker. The legacy vercel.json disables Git deployments on the former host.
- Check the entrance, catalog, checkout quote, protected dashboard, private download access and the app installation on www. Verify payment callbacks and delivery with an authorized test order. Confirm HTTPS, the apex redirect and that private responses are never cached.
- Roll back only to a known good version using the same database. After the first write on Neon, switching to the retired database risks losing new transactions. Reconcile all writes first. Keep mail DNS records intact. Never restore the old web DNS records as part of a routine Worker rollback.

The 01:00 UTC retry job requires `ENABLE_RECEIPT_RETRIES=true`. Review pending receipts before enabling it. Leave `ENABLE_CART_REMINDERS` unset. The two jobs default to off. Contact form forwarding and purchase receipts run independently of these schedules.

See [Cloudflare secrets](https://developers.cloudflare.com/workers/configuration/secrets/) and [OpenNext](https://opennext.js.org/cloudflare/get-started).
