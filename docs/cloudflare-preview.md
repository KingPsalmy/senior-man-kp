# Cloudflare preview

Use the [current release guide](cloudflare.md) and [configuration reference](../README.md). The production Worker serves the store and Studio Manager together.

Keep preview addresses disabled in production. For development use the separate test database and storage, test payment settings and isolated mail delivery. Never connect public previews to the production database or turn on their scheduled tasks.
