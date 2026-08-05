# Next.js host

`host/` is the Next.js frontend. It uses the App Router for public tenant pages, authentication, the dashboard, and API route handlers.

## Run locally

From the repository root:

```bash
npm run dev:host
```

Or run `npm run dev` inside `host/`. The app listens on http://localhost:3000 and expects the CMS at http://localhost:1337.

Copy `host/.env.example` to `host/.env.local` and set any values needed for your environment.

## Structure

- `app/` contains routes and Next.js special files.
- `app/api/` contains Route Handler entrypoints.
- `components/` contains reusable UI.
- `lib/` contains server and domain code, including shared types.

Run checks from `host/` with `npm run typecheck`, `npm run lint`, `npm test`, or `npm run build`.
