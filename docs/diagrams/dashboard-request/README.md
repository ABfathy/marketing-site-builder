# Dashboard request

![Dashboard request](./dashboard-request.svg)

The first dashboard page load runs on the Next.js server. It reads the sealed session cookie, refreshes an expired access token when possible, and asks Strapi for the organization or site data. Strapi checks the person's membership and role before returning private data.

Changes from the editor take a second path through the dashboard API proxy. Before forwarding a request, the proxy checks its origin, limits the allowed upstream path, caps the body size, and adds the access token. If Strapi returns 401, the proxy refreshes once and retries. Strapi still repeats the organization, site, role, and resource checks before saving.

Private responses carry no-store headers, so they are not reused as public content.

## When something goes wrong

- No session returns 401 or redirects to login, depending on whether the request came from a page or the API.
- A request from the wrong origin, an unsafe path, or an oversized body is rejected before it reaches Strapi.
- A person who belongs to one organization cannot use a changed URL to reach another.
- A failed refresh clears the session instead of retrying forever.

## Code

- [Server dashboard reads](../../../host/lib/dashboard/client.ts)
- [Dashboard API proxy](<../../../host/app/api/dashboard/[...path]/route.ts>)
- [Private response headers](../../../host/lib/dashboard/response.ts)
- [Dashboard routes](../../../cms/src/api/dashboard/routes/dashboard.ts)
- [Dashboard controller and access checks](../../../cms/src/api/dashboard/controllers/dashboard.ts)

[Open the SVG](./dashboard-request.svg) · [Open the editable Excalidraw source](./dashboard-request.excalidraw.json)

