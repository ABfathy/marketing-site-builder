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

## CMS-backed checks

With the CMS running and its fixtures seeded:

```bash
npm --prefix cms run verify:m1
npm --prefix cms run verify:m2
npm --prefix cms run verify:m3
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
