# Editor locks and concurrency

![Editor locks and concurrency](./editor-locks-and-concurrency.svg)

A lock is a short lease on one editable part of a page. When Editor A opens a section, Strapi makes an atomic claim and returns a private lease token with an expiry time. If Editor B asks for the same section while that lease is active, Strapi returns a locked response with enough owner information for the dashboard to explain the conflict.

The editor renews all of its active leases in batches. A heartbeat only succeeds when the owner and lease token still match. If the browser closes or loses its connection, the lease expires and another editor can claim the section.

Saving has a stricter check than the lock display. The request must include the lease token and the version the editor started from. Strapi checks both inside the save path, then writes the content and revision together. The lock answers “who may save?” while the version answers “did the content change since editing began?”

## When something goes wrong

- An active lock conflict returns 423 Locked.
- A missing, expired, or wrong lease token cannot save.
- A stale base version returns 409 Conflict instead of overwriting newer work.
- The dashboard's polling is only a helpful status view. The database check at save time is the final decision.

## Code

- [Lock storage and lease checks](../../../cms/src/utils/dashboard-locks.ts)
- [Dashboard lock endpoints](../../../cms/src/api/dashboard/routes/dashboard.ts)
- [Editor lock client](../../../host/lib/dashboard/editor/locks.ts)
- [Save request and version checks](../../../host/lib/dashboard/editor-save.ts)
- [Edit lock schema](../../../cms/src/api/edit-lock/content-types/edit-lock/schema.json)

[Open the SVG](./editor-locks-and-concurrency.svg) · [Open the editable Excalidraw source](./editor-locks-and-concurrency.excalidraw.json)

