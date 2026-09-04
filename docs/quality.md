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
M1-M6 delivery, dashboard, scheduling, extensibility, lock, invitation, and
outbox checks. Use `npm run test:unit` only when intentionally requesting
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

The Dashboard AI pilot has a focused mocked-provider journey:

```bash
npm --prefix host run test:e2e -- tests/e2e/dashboard-ai.spec.ts
```

It covers streamed conversation, pet movement and mobile clamping, light/dark
and reduced-motion behavior, the full Changes review, apply/save/undo, manual
Page creation availability, and viewer hiding. Set `DASHBOARD_E2E_PASSWORD` (or
`DASHBOARD_SEED_PASSWORD`) to run it against the seeded services. Keep any live
Gemini smoke test in staging only.

## Behavior checklist

- The same Page path resolves independently for two Sites.
- Anonymous delivery never returns draft content.
- Dashboard requests re-check Organization, Site, and role access.
- Cross-Site relations are rejected or omitted.
- A missing Site or Page returns a safe 404.
- A publish changes the next public response after durable revalidation delivery.
- Duplicate Page paths and active invitations return deterministic conflicts.
- Outbox failures retain attempts, next-run time, and last error.
- Upload validation uses bytes and decoder metadata, not the client MIME claim.
- Tokens, cookies, and draft payloads do not appear in client bundles or logs.

## Done means

- The relevant tests and checks pass.
- A new CMS field or block has matching host types, UI or renderer work, and fixture coverage.
- Contract changes are recorded in [architecture.md](./architecture.md) and [decisions.md](./decisions.md) when needed.
- Environment secrets stay out of source control.
