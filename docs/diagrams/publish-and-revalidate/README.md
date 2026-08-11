# Publish and revalidate

![Publish and revalidate](./publish-and-revalidate.svg)

Publishing now runs while the page's draft row is locked. Strapi copies the approved draft into the published version, records the action, and sends a signed notice to the Next.js host. The host marks the affected page and site cache tags stale.

A scheduled publication saves an immutable snapshot of the draft. When its time arrives, one worker claims the job with a conditional database update and keeps that claim alive with a heartbeat. The worker restores the saved snapshot and enters the same locked publish path used by an immediate publication. This means later edits cannot quietly change what the schedule will publish.

The host uses stale-while-revalidate behavior. Marking a tag stale is quick and does not rebuild every page at once. The next matching visit starts the refresh and may receive the previous published response once; later visits receive the new one.

## When something goes wrong

- The draft-row lock keeps a manual publish, edit, and scheduled publish from crossing at the wrong moment.
- Only one worker can own an active schedule claim.
- A worker that loses its claim stops before publishing.
- Failed jobs keep their status and error details for the dashboard and audit trail.
- The revalidation endpoint requires a shared secret and validates the site, path, language, and scope.

## Code

- [Publish controller](../../../cms/src/api/dashboard/controllers/dashboard.ts)
- [Scheduled publication worker](../../../cms/src/api/scheduled-publication/services/scheduled-publication.ts)
- [Publish lifecycle and host notice](../../../cms/src/index.ts)
- [Signed revalidation route](../../../host/app/api/revalidate/route.ts)
- [Cache tag rules](../../../host/lib/cms/cache-tags.ts)

[Open the SVG](./publish-and-revalidate.svg) · [Open the editable Excalidraw source](./publish-and-revalidate.excalidraw.json)

