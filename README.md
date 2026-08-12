![marketing-site-builder banner](docs/assets/marketing-site-builder-banner.png)

![marketing-site-builder landing page](docs/assets/marketing-site-builder-landing.gif)

# marketing-site-builder

A multi-tenant marketing site platform built with Strapi and Next.js.

It pairs published tenant sites with a private visual editor, localized drafts, role-aware collaboration, scheduled publishing, and Miko an AI Page partner that turns explicit editing requests into reviewable proposals.

[Project docs](docs/README.md) · [Architecture](docs/architecture.md) · [Dashboard AI pet](docs/dashboard-ai.md) · [Quality checks](docs/quality.md)

## What it includes

- Published tenant sites resolved by hostname, locale, and Page path.
- Strapi-managed Organizations, Sites, Pages, reusable blocks, relations, and media.
- A private dashboard with Viewer, Editor, Admin, and Owner roles.
- Visual draft editing, responsive preview, regional locks, and stale-write protection.
- Immediate and scheduled publication with targeted Next.js cache revalidation.
- English and Arabic content across dashboard drafts and public delivery.
- Miko AI chat, deterministic Page audits, Site-media search, and human-approved Page-edit proposals.

## Architecture

The repository contains two independent applications with separate dependencies
and lockfiles. The root package runs and verifies them together; it is not an
npm workspaces monorepo.

[![System overview](docs/diagrams/system-overview/system-overview.svg)](docs/diagrams/system-overview/README.md)

- `cms/` — Strapi content models, private dashboard API, publishing, fixtures,
  and runtime verification.
- `host/` — Next.js public sites, dashboard, session bridge, editor, AI route,
  and cache revalidation.
- `shared/` — the block capability registry shared by both applications.
- `docs/` — project scope, architecture, decisions, quality checks, feature
  guides, and editable diagrams.

### Dashboard AI pet

Miko answers Page questions without changing the draft. Read tools run on the
host against verified context; explicit edits become typed proposals that must
pass application validation and the editor's existing review, lock, reducer,
and save path. Gemini has no direct CMS mutation or publication path.

[![Dashboard AI pet flow](docs/diagrams/dashboard-ai/dashboard-ai.svg)](docs/diagrams/dashboard-ai/README.md)

Read the [feature contract and Google Cloud setup](docs/dashboard-ai.md), or
open the [diagram explanation and code map](docs/diagrams/dashboard-ai/README.md).

## Local development

Requirements: Node.js 20–26 and npm.

```bash
npm run setup
cp cms/.env.example cms/.env
cp host/.env.example host/.env.local
npm run dev
```

- CMS admin: <http://localhost:1337/admin>
- Host and dashboard: <http://localhost:3000>

Seed the public fixtures, then add dashboard users and memberships when needed:

```bash
npm run seed
npm run seed:dashboard
```

The seed flow rebuilds the tracked `atelier`, `meridian`, and `signal` demo
Sites and their media. Dashboard AI is disabled by default; its server-only
configuration and ADC setup are documented in [docs/dashboard-ai.md](docs/dashboard-ai.md).

## Verify

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Run the browser suite against the local services with `npm run test:e2e`. The
[quality guide](docs/quality.md) lists focused CMS and Dashboard AI checks.

## Documentation

Start with the [documentation map](docs/README.md). The complete diagram set is
available in the [system diagram index](docs/diagrams/README.md), including:

- [Public site request](docs/diagrams/public-site-request/README.md)
- [Authentication and session](docs/diagrams/auth-and-session/README.md)
- [Dashboard request](docs/diagrams/dashboard-request/README.md)
- [Dashboard AI pet](docs/diagrams/dashboard-ai/README.md)
- [Editor locks and concurrency](docs/diagrams/editor-locks-and-concurrency/README.md)
- [Next.js rendering](docs/diagrams/nextjs-rendering/README.md)
- [Publish and refresh](docs/diagrams/publish-and-revalidate/README.md)
- [CMS content model and field specification](docs/diagrams/cms-data-model/README.md)
