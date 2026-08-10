# Quality checks

Use the smallest check that proves the change. Run the full set before a release or a cross-boundary change.

## Standard checks

Run from the repository root:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

`npm test` runs both the fast Vitest suite and a self-contained CMS runtime
suite. The runtime suite creates an ignored disposable SQLite database, rebuilds
and seeds all marketing and dashboard fixtures, starts Strapi, and executes the
M1-M6 delivery, dashboard, scheduling, extensibility, lock, and invitation
concurrency checks. Use `npm run test:unit` only when intentionally requesting
the fast subset.

## CMS-backed checks

To rerun one CMS-backed check while a seeded CMS is already running:

```bash
npm --prefix cms run verify:m1
npm --prefix cms run verify:m2
npm --prefix cms run verify:m3
npm --prefix cms run verify:m4
npm --prefix cms run verify:m5
npm --prefix cms run verify:m6
```

These checks cover published delivery, renderer fixtures, dashboard draft isolation, and cross-Site relation safety.

## Browser checks

With both services running:

```bash
npm run test:e2e
```

The browser suite should cover a published Site, a missing Site or Page, and the dashboard draft flow.

## Behavior checklist

- The same Page path resolves independently for two Sites.
- Anonymous delivery never returns draft content.
- Dashboard requests re-check Organization, Site, and role access.
- Cross-Site relations are rejected or omitted.
- A missing Site or Page returns a safe 404.
- A publish changes the next public response after revalidation.
- Tokens, cookies, and draft payloads do not appear in client bundles or logs.

## Done means

- The relevant tests and checks pass.
- A new CMS field or block has matching host types, UI or renderer work, and fixture coverage.
- Contract changes are recorded in [architecture.md](./architecture.md) and [decisions.md](./decisions.md) when needed.
- Environment secrets stay out of source control.
