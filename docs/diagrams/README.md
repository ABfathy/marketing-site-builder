# System diagrams

Start with the [system overview](./system-overview/README.md), then open the flow that matches the part of the system you are working on.

| Diagram | Explains |
| --- | --- |
| [System overview](./system-overview/README.md) | The two apps and the main paths through them. |
| [Public site request](./public-site-request/README.md) | Tenant routing, published delivery, validation, and the public data cache. |
| [Authentication and session](./auth-and-session/README.md) | Login, one-time invitations, token rotation, and logout. |
| [Dashboard request](./dashboard-request/README.md) | Server reads, browser changes, proxy checks, and CMS access checks. |
| [Dashboard AI pet](./dashboard-ai/README.md) | Verified AI conversation, read-only tools, proposal review, and the existing draft save path. |
| [Editor locks and concurrency](./editor-locks-and-concurrency/README.md) | Leases, heartbeats, ownership conflicts, and stale-version protection. |
| [Next.js rendering](./nextjs-rendering/README.md) | Request-time tenant rendering, tagged caching, and stale-while-revalidate refresh. |
| [Publish and refresh](./publish-and-revalidate/README.md) | Immediate and scheduled publishing, worker claims, and cache invalidation. |
| [CMS content model](./cms-data-model/README.md) | Full field tables, relations, dashboard records, and the original design references. |

The architecture folders contain an SVG, editable Excalidraw element data, and a short explanation. The CMS content-model folder keeps the full hand-written specification and its original reference images instead.
