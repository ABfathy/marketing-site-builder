# marketing-site-builder

A marketing site builder with a Strapi CMS and a Next.js frontend.

## Project structure

- `cms/`: Strapi content models, admin, API, and seed scripts.
- `host/`: Next.js public sites, dashboard, and API route handlers.
- `docs/`: project scope, architecture, roadmap, decisions, and checks.
- `package.json`: root commands for both apps.

`cms/` and `host/` keep separate dependencies and lockfiles. The root package is an orchestration layer, not an npm workspaces monorepo.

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
