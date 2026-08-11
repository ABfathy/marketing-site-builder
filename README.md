# marketing-site-builder

A marketing site builder with a Strapi CMS and a Next.js frontend.

## Project structure

- `cms/`: Strapi content models, admin, API, and seed scripts.
- `host/`: Next.js public sites, dashboard, and API route handlers.
- `docs/`: project scope, architecture, roadmap, decisions, and checks.
- `package.json`: root commands for both apps.

`cms/` and `host/` keep separate dependencies and lockfiles. The root package is an orchestration layer, not an npm workspaces monorepo.

## System diagrams

[![System overview](docs/diagrams/system-overview/system-overview.svg)](docs/diagrams/system-overview/README.md)

Start with the [system overview](docs/diagrams/system-overview/README.md), then open the flow you need:

- [Public site request](docs/diagrams/public-site-request/README.md)
- [Authentication and session](docs/diagrams/auth-and-session/README.md)
- [Dashboard request](docs/diagrams/dashboard-request/README.md)
- [Editor locks and concurrency](docs/diagrams/editor-locks-and-concurrency/README.md)
- [Next.js rendering](docs/diagrams/nextjs-rendering/README.md)
- [Publish and refresh](docs/diagrams/publish-and-revalidate/README.md)
- [CMS content model and field specification](docs/diagrams/cms-data-model/README.md)
- [Dashboard AI pet](docs/diagrams/dashboard-ai/README.md)

The [diagram index](docs/diagrams/README.md) keeps the full set in one place.

## Start locally

```bash
npm run setup
cp cms/.env.example cms/.env
npm run dev
```

- CMS admin: http://localhost:1337/admin
- Frontend: http://localhost:3000

Seed local marketing data with `npm run seed`. On a fresh checkout this creates
the ignored `cms/.tmp/data.db`, initializes the content types, and rebuilds the
Organizations, Sites, Pages, related content, and uploaded media from the
tracked fixtures under `cms/data/`. Run `npm run seed:dashboard` afterward when
you also need the local dashboard users and memberships.

Read [docs/README.md](docs/README.md) for the documentation map.
