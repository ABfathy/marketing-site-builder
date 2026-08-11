# Public site request

![Public site request](./public-site-request.svg)

A public request starts with the hostname and URL path. The Next.js route turns those values into a site, language, and normalized page path. If the hostname or path is not valid, the request stops with a safe not-found page.

For a valid request, the host asks Strapi's delivery API for published content only. The response is checked before it is used, then the site shell and page blocks are rendered. Repeated reads during the same render are shared. In staging and production, the CMS response also goes into Next.js's tagged data cache.

## When something goes wrong

- An unknown site or unpublished path returns a not-found page. It does not fall back to another tenant.
- Delivery queries are scoped by site, language, and path, so content cannot drift between sites.
- A malformed CMS response is rejected instead of being rendered.
- The timed cache lasts 5 minutes locally, 60 seconds in staging, and 24 hours in production. Publishing can mark its tags stale sooner.

## Code

- [Tenant page route](<../../../host/app/(sites)/site-content/[tenant]/[[...path]]/page.tsx>)
- [Server-side CMS client](../../../host/lib/cms/client.server.ts)
- [Cache tag rules](../../../host/lib/cms/cache-tags.ts)
- [Published page delivery](../../../cms/src/utils/page-delivery.ts)
- [Block registry](../../../host/components/blocks/registry.tsx)

[Open the SVG](./public-site-request.svg) · [Open the editable Excalidraw source](./public-site-request.excalidraw.json)
