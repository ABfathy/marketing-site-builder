# marketing-site-builder

A marketing/blog site in two parts:

- **`cms/`** — [Strapi 5](https://strapi.io) headless CMS (content authoring + REST/GraphQL API). Runs on port **1337**.
- **`host/`** — [Next.js 16](https://nextjs.org) frontend. Runs on port **3000**.

The root `package.json` is a thin orchestration layer (not an npm-workspaces monorepo): each subproject keeps its own dependencies and lockfile, and the root scripts shell into them via `npm --prefix`.

## Current stage

- ~~M1 published delivery slice~~ — complete for the three seeded tenants: Site-scoped published delivery, local subdomain/path routing, safe 404s, and CMS/host tests are implemented.
- ~~M2 renderer implementation~~ — complete for the Atelier, Meridian, and Signal themes, all current Page blocks, Site shell, metadata, responsive layouts, and committed visual baselines.
- M2 acceptance hardening remains: broader accessibility/security coverage and a clean end-to-end verification run.
- The authenticated customer dashboard foundation is implemented: Strapi Users & Permissions login/invitations, Organization memberships, Viewer/Editor/Admin/Owner authorization, published/draft views, draft editing, publish/unpublish, audit events, and signed public-cache revalidation.
- The editor's draft preview is intentionally private and in-canvas. The toolbar opens the published site separately; new Article/Event/People feed blocks remain CMS-created until relation selectors are added.
- Production hardening remains for deployment secrets, email delivery, database migration, observability, and custom domains.

## Getting started

Install dependencies for both subprojects:

```bash
npm run setup
```

Configure the CMS environment — copy `cms/.env.example` to `cms/.env` and fill in `APP_KEYS` and the secret/salt values.

Run both dev servers together:

```bash
npm run dev
```

- CMS admin: http://localhost:1337/admin
- Frontend: http://localhost:3000

Optionally, seed the CMS with marketing content:

```bash
npm run seed
```

For local dashboard smoke users, set a local-only password and run:

```bash
DASHBOARD_SEED_PASSWORD='change-me-locally' npm run seed:dashboard
```

The seeded accounts are `owner@example.com`, `admin@example.com`, `editor@example.com`, and `viewer@example.com`. In production, use real invited accounts and configure `DASHBOARD_SESSION_SECRET`, `RESEND_API_KEY`, `HOST_REVALIDATE_URL`, and `REVALIDATE_SECRET` instead of the local seed flow.

## Scripts

Run these from the repository root:

| Command | Description |
| --- | --- |
| `npm run setup` | Install dependencies for both `cms/` and `host/` |
| `npm run dev` | Run both dev servers together (Strapi + Next.js) |
| `npm run dev:cms` | Run only the CMS dev server |
| `npm run dev:host` | Run only the frontend dev server |
| `npm run build` | Build both projects (cms, then host) |
| `npm run start` | Run both in production mode |
| `npm run lint` | Lint `host/` |
| `npm run typecheck` | Typecheck `cms/` and `host/` |
| `npm test` | Run the host Vitest suite |
| `npm run test:e2e` | Run the host Playwright suite; local CMS data must be running |
| `npm run seed` | Seed the CMS with marketing content |
| `npm run seed:dashboard` | Seed local owner/editor/viewer dashboard accounts (requires `DASHBOARD_SEED_PASSWORD`) |

> Running `npm install` at the root only installs the orchestration tooling (`concurrently`); use `npm run setup` to install the subprojects. You can also work inside `cms/` or `host/` directly with their own npm scripts.
