# Next.js rendering and cache

![Next.js rendering and cache](./nextjs-rendering.svg)

The build compiles the routes, page blocks, and server code, but it does not prebuild a page for every tenant. The tenant route reads the request headers to identify the site, so Next.js renders that route when a request arrives.

During that render, React shares repeated calls for the same page. The underlying Strapi request uses Next.js's data cache in every environment. It lasts 5 minutes locally, 60 seconds in staging, and 24 hours in production. Cache tags describe the site, language, and page path, so publishing can mark a smaller set of entries stale before their timer ends.

The server turns the published CMS response into HTML plus the React Server Component payload. The browser displays that result and starts only the client-side controls that need interaction.

Publishing sends a signed request to the host. The host chooses the affected page or site tags and calls `revalidateTag(tag, "max")`. This marks matching data stale. On the next visit, Next.js may serve the stale value once while it refreshes that data in the background. A later visit receives the refreshed value.

## What this means

- Tenant pages are request-time rendered, not statically generated per tenant at build time.
- Request-time rendering does not mean every request reaches Strapi. The data cache can supply the published content.
- Dashboard drafts do not use this public delivery path.
- A bad CMS response is rejected before page blocks receive it.

## Code

- [Tenant page route](<../../../host/app/(sites)/site-content/[tenant]/[[...path]]/page.tsx>)
- [Server-side CMS client and cache times](../../../host/lib/cms/client.server.ts)
- [Cache tag rules](../../../host/lib/cms/cache-tags.ts)
- [Signed revalidation route](../../../host/app/api/revalidate/route.ts)
- [Page renderer](../../../host/components/site/site-page.tsx)
- [Block registry](../../../host/components/blocks/registry.tsx)

[Open the SVG](./nextjs-rendering.svg) · [Open the editable Excalidraw source](./nextjs-rendering.excalidraw.json)
