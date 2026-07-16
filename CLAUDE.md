# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

This is a two-part project for a marketing/blog site.

- **`cms/`** — Strapi 5 headless CMS (content authoring + REST/GraphQL API). Serves on port **1337**.
- **`host/`** — Next.js 16 frontend. Serves on port **3000**. This is intended to consume the CMS API, but is currently still the default `create-next-app` scaffold (`app/page.tsx` is untouched); wiring the two together is pending work.

The root `package.json` is a thin orchestration layer, **not** an npm-workspaces monorepo: `cms/` and `host/` each keep their own `package.json`, `node_modules`, lockfile, and `tsconfig.json` (deliberately un-hoisted — they use conflicting React versions and Strapi is sensitive to dependency hoisting). The root scripts just shell into each subproject via `npm --prefix`.

**Root commands** (run from repo root):
- `npm run setup` — install dependencies for both subprojects
- `npm run dev` — run both dev servers together (Strapi + Next.js) via `concurrently`
- `npm run dev:cms` / `npm run dev:host` — run one dev server
- `npm run build` — build both (cms then host)
- `npm run start` — run both in production mode
- `npm run lint` — lint `host/`
- `npm run seed` — seed the CMS (see below)

Running `npm install` at the root only installs the orchestration tooling (`concurrently`); it does **not** install the subprojects — use `npm run setup` (or install inside each folder) for that.

## cms/ — Strapi 5

Strapi `5.50.1` on TypeScript. Content is the Strapi blog starter: content types **article**, **author**, **category** (collection types) plus **about** and **global** (single types), living under `src/api/<name>/`. Each API folder holds `content-types/*/schema.json` (the data model) + `controllers`, `routes`, `services` that are plain `factories.createCore*` calls — no custom logic yet, so behavior is fully driven by the schemas. Reusable field groups (`media`, `quote`, `rich-text`, `seo`, `slider`) live in `src/components/shared/`; articles compose them via a `blocks` dynamic zone.

**To change the data model, edit `schema.json`** (and add components under `src/components/`) rather than writing controller code — Strapi generates the CRUD API and admin UI from it.

Commands (run in `cms/`):
- `npm run develop` — start with admin auto-reload (use this for development)
- `npm run start` — start without auto-reload (production-style)
- `npm run build` — build the admin panel
- `npm run seed:example` — import demo content from `data/data.json` + `data/uploads/` via `scripts/seed.js`. **Only runs on a fresh DB**; it no-ops if seed data was already imported (clear the DB to re-run).

Database defaults to **SQLite** at `cms/.tmp/data.db` (gitignored); `config/database.ts` also supports `postgres`/`mysql` via `DATABASE_CLIENT`. Copy `.env.example` to `.env` and set real values for `APP_KEYS` and the secret/salt vars before running.

## host/ — Next.js 16

Next.js `16.2.10` with React 19, App Router (`app/`), and Tailwind CSS v4 (configured via `@tailwindcss/postcss` in `postcss.config.mjs` — there is no `tailwind.config`).

**IMPORTANT (from `host/AGENTS.md`):** This is a newer Next.js than your training data. APIs, conventions, and file structure may differ from what you expect. **Read the relevant guide in `host/node_modules/next/dist/docs/` before writing Next.js code**, and heed deprecation notices.

Commands (run in `host/`):
- `npm run dev` — start dev server on http://localhost:3000
- `npm run build` — production build
- `npm run start` — serve the production build
- `npm run lint` — ESLint (flat config in `eslint.config.mjs`, extends `next/core-web-vitals` + `next/typescript`)

There is no test runner configured in either project.
