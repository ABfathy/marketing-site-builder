# Repository instructions

This repository contains two independent apps:

- `cms/` is the Strapi CMS and content API.
- `host/` is the Next.js App Router frontend.

Each app has its own `package.json`, lockfile, and dependencies. The root scripts run them together; this is not an npm workspaces monorepo.

## Next.js

- Read the relevant guide under `host/node_modules/next/dist/docs/` before changing Next.js code.
- Keep `host/app/` for route entries and Next.js special files. Put reusable UI in `host/components/` and server or domain code in `host/lib/`.
- Keep shared contracts in the owning `host/lib/<domain>/types.ts` file. Component-only props may stay with the component.
- Keep API entrypoints in `host/app/api/**/route.ts`; put reusable API and auth logic in `host/lib/`.
- Use route groups by purpose: `(auth)`, `(dashboard)`, and `(sites)`.

## CMS

- Define content types through the Strapi schemas under `cms/src/api/` and reusable components under `cms/src/components/`.
- Edit source schemas and components, not generated admin output.
- Keep CMS credentials and other secrets on the server.
