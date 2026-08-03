# Marketing Site Builder host

The host is the public Next.js renderer and authenticated customer dashboard. Public tenant delivery remains published-only; editors receive draft data through a private dashboard endpoint and the in-editor Live draft preview canvas. The browser never receives a Strapi delivery credential.

## Current status

~~The host is still the default Next.js starter.~~ It now renders the CMS-driven Atelier, Meridian, and Signal tenants with their themed Site shells and current Page blocks. The `/` route is a public workspace landing page with links to the Organizations directory and Strapi Admin. Guests can browse `/organizations`, open an organization, and click directly through to a published site without signing in. After signing in, those same organization routes use the authenticated dashboard; private page review, editing, members, and publishing utilities remain protected.

## Local development

From the monorepo root, start both services with one command:

```bash
npm run dev
```

This starts Strapi on `1337` and Next.js on `3000`. If you need to start them independently, use `npm run dev:cms` and `npm run dev:host` from the root. Do not run both approaches at the same time, or one of the services may report that its port is already in use.

The seeded tenants can be opened with the production-shaped local URL:

```text
http://atelier.localhost:3000
http://meridian.localhost:3000
```

The fallback path shape is also supported:

```text
http://localhost:3000/atelier
```

## Environment

Copy `host/.env.example` to `host/.env.local` for the selected deployment environment. The host currently uses these server-side variables:

| Variable | Local default | Purpose |
| --- | --- | --- |
| `STRAPI_URL` | `http://localhost:1337` | CMS base URL |
| `STRAPI_DELIVERY_TOKEN` | unset | Optional server-to-server delivery token |
| `ROOT_DOMAIN` | unset | Production platform root domain; subdomain routing is enabled when set |
| `DELIVERY_CACHE_STAGE` | `development` | `development`, `staging`, or `production` cache policy |
| `DELIVERY_TOKEN_REQUIRED` | `false` | Fail host startup/request validation when no delivery token is configured |
| `DASHBOARD_SESSION_SECRET` | unset | Required in production to encrypt the dashboard session cookie |
| `REVALIDATE_SECRET` | unset | Shared secret for CMS-to-host public cache invalidation |

Published delivery is uncached locally, 60 seconds in staging, and 300 seconds in production. Page publishes invalidate the exact localized Page tag; Site and related-content publishes invalidate the localized Site shell tags. The first newsletter form is intentionally a dummy interaction and does not send email.

When editing an existing Page in the dashboard, save the draft first and then publish it from the same document. Populated Article/Event/People relations are reduced to IDs before save and revalidated against the owning Site. New relation-backed feed blocks must currently be created in the CMS; existing feed blocks remain editable in the dashboard.

Dashboard onboarding is invite-only. Owners and admins invite a user from an Organization's People panel; local development logs a one-time invitation URL when Resend is not configured. The dashboard page editor uses structured block fields for page metadata, supported sections, hero slides, and FAQ items while preserving connected CMS relations and media.

## Fonts and images

Typography uses `next/font/google` in `app/layout.tsx`. The CMS theme selects from the loaded font variables, so Atelier defaults to Playfair Display for headings and DM Sans for body and labels while other supported theme fonts remain available without browser requests to Google Fonts.

During development, Strapi media uses `next/image` with `unoptimized` so the browser can load `http://localhost:1337/uploads/...` directly. This avoids Next.js rejecting loopback addresses in its image optimizer. Production leaves optimization enabled; the production CMS/media host must therefore be reachable by the Next.js server and match `next.config.ts` `remotePatterns`.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

With Strapi running, the CMS-backed M1 contract check is:

```bash
npm --prefix cms run verify:m1
```

With the dashboard users seeded and both local services running, the M3 draft-isolation and relation round-trip check is:

```bash
DASHBOARD_SEED_PASSWORD='change-me-locally' npm --prefix cms run verify:m3
```

The Playwright suite expects the local Strapi fixture to be running and covers both local URL shapes plus two seeded tenants. Install the browser once with `npx playwright install chromium chromium-headless-shell` if Playwright reports a missing runtime.
