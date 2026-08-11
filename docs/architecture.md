# Architecture

## Boundaries

### CMS

`cms/` is the Strapi application. It owns content types, reusable components, draft/publish state, memberships, and the admin UI.

- Content types and schemas live under `cms/src/api/`.
- Reusable Strapi components live under `cms/src/components/`.
- Seed and verification commands live under `cms/scripts/`.

### Host

`host/` is the Next.js App Router application. It owns routing, rendering, the session bridge, the dashboard UI, and server-side CMS access.

- `host/app/` contains route entries and Next.js special files.
- `host/app/api/` contains Route Handler entrypoints.
- `host/components/` contains reusable UI.
- `host/lib/` contains server and domain logic plus shared types.

The browser does not receive Strapi delivery, preview, or webhook secrets.

## Public request

```text
hostname/path
  -> normalize and resolve Site
  -> resolve Page path within that Site
  -> fetch published render data from Strapi
  -> render the Site shell and Page blocks
```

The public delivery contract is server-side and Site-scoped:

```text
GET /api/delivery/sites/:siteSlug/page?path=/about
```

Public delivery must always use published content. The lookup identity is `Site.slug + Page.path`; a Page path alone is not enough.

Public delivery uses the host-based form `atelier.localhost:3000/about` locally and `{siteSlug}.{ROOT_DOMAIN}/{pagePath}` in deployed environments.

## Dashboard request

```text
session
  -> authorize Organization membership
  -> authorize Site access
  -> read or mutate CMS data
  -> render draft data privately in the dashboard
```

Draft responses are private and must not enter the public cache or search indexes. Every Organization, Site, and Page identifier from the browser is checked again on the server.

## Publish flow

```text
CMS publish/unpublish
  -> signed request to the host
  -> map the change to known cache tags
  -> revalidate affected public data
```

## Rules for new content

When adding a CMS field, block, or relation:

1. Change the Strapi schema or component.
2. Update the host type and response adapter.
3. Add or update the renderer or dashboard field.
4. Add fixture data and a check for the behavior.

Keep one contract in one place. Link to it from other docs instead of copying it.

## Dashboard AI proposals

The Dashboard AI pet is a host-side orchestration feature. It streams
conversational Page guidance, executes bounded read-only Page-audit and
Site-media search tools, and exposes narrow copy, section, and whole-Page
proposal tools only for explicit edits. Selection scope is enforced after
validation. Approved operations enter the existing editor reducer and regional
lock/save path; the provider never calls CMS mutation or publication endpoints
directly. Proposal review happens in the editor Changes tab.

See [Dashboard AI pet](./dashboard-ai.md) for the proposal, concurrency, undo,
session, and rollout contract.
