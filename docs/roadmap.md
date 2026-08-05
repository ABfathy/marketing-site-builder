# Roadmap

Keep this file short. It records current work, not a history of every task.

## Complete

- Published Site and Page delivery with hostname and path routing.
- Safe 404 behavior and Site-scoped content queries.
- Shared renderer for the current Page blocks and seeded themes.
- Invite-only dashboard access with role-aware Organization and Site checks.
- Private draft rendering, page editing, media controls, publish/unpublish, and audit events.
- Host revalidation route and CMS notifications for published changes.

## Next

- [ ] Finish role-matrix coverage and dashboard accessibility checks.
- [ ] Complete Site-shell editing and add the remaining relation selectors.
- [ ] Test publish -> revalidation -> fresh public response end to end.
- [ ] Add explicit empty, loading, unavailable, and unsupported-block behavior where it is still missing.
- [ ] Run the security and release checks against a seeded staging setup.

Each item is complete when the behavior works, the relevant check passes, and the docs still describe it accurately.

## Later

- Custom domain verification and routing.
- Detail routes for Articles, Events, Authors, or Categories if the product needs them.
- Real newsletter delivery, scheduled publishing, localization, and billing.

## Working rule

Keep only the next few tasks here. If a task grows into a new feature, write its contract in [architecture.md](./architecture.md) before adding a long task list.
