# Strapi CMS

`cms/` is the Strapi 5 backend. It provides the admin UI and content API on http://localhost:1337.

## Run locally

From the repository root:

```bash
cp cms/.env.example cms/.env
npm run dev:cms
```

Or run `npm run develop` inside `cms/`. Seed local marketing data with `npm run seed` from the root.

## Structure

- `src/api/` contains content types and their schemas.
- `src/components/` contains reusable Strapi components.
- `scripts/` contains project seed and verification commands.

Change the source schemas and components rather than generated admin output. Keep secrets in `cms/.env` and out of source control.
