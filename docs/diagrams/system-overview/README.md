# System overview

![System overview](./system-overview.svg)

The Next.js host is the public entry point and the private dashboard. A visitor's hostname and path select one site and load published content. An editor signs in, opens the dashboard, and works with drafts through protected server routes.

Strapi owns the content rules and the final access checks. It reads and writes the CMS database, keeps draft and published versions separate, and tells the host when public cache entries should be refreshed. CMS credentials stay on the server.

## Boundaries that matter

- One host serves many sites, but every delivery request is scoped to one site.
- Public routes receive published content only.
- Dashboard requests require a session and repeat access checks in Strapi.
- Next.js renders the page; Strapi owns content, membership, editing, and publication.

## Code and deeper diagrams

- [Architecture notes](../../architecture.md)
- [Public request flow](../public-site-request/README.md)
- [Dashboard request flow](../dashboard-request/README.md)
- [Server-side CMS client](../../../host/lib/cms/client.server.ts)
- [Dashboard controller](../../../cms/src/api/dashboard/controllers/dashboard.ts)

[Open the SVG](./system-overview.svg) · [Open the editable Excalidraw source](./system-overview.excalidraw.json)

