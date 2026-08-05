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

Seed local marketing data with `npm run seed`.

Read [docs/README.md](docs/README.md) for the documentation map.
