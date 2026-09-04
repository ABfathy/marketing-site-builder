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

### Trusted edge authority

Production routing accepts forwarded host and protocol only in a signed edge envelope. The signature covers `v1.<unix timestamp>.<host>.<protocol>` with HMAC-SHA256 and expires after five minutes. The edge must remove client-supplied `x-forwarded-*` and trusted-signature headers before adding its own. The host allowlist contains localhost, the configured root domain, one tenant subdomain level, and the exact dashboard host. Production fails closed without `ROOT_DOMAIN` and `TRUSTED_PROXY_SECRET`.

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

Public delivery uses the host-based form `atelier.localhost:3000/about` locally and `{siteSlug}.{ROOT_DOMAIN}/{pagePath}` in deployed environments. Page identity is stored with a Site foreign key and a database-enforced Site/locale/path uniqueness check. Strapi's separate draft and published rows use matching partial unique indexes so one document can publish without weakening cross-document uniqueness.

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
  -> commit the domain change and host-revalidation outbox row
  -> cron claims at most 20 jobs
  -> signed request to the host
  -> map the change to known cache tags
```

Outbox delivery is at-least-once. Jobs retry with persisted attempts and exponential backoff, recover after ten minutes, and become terminal `failed` after ten attempts. Terminal errors emit `[outbox] terminal_failure`. Audit events carry a unique event ID; email and cache invalidation handlers are idempotent.

## Rules for new content

When adding a CMS field, block, or relation:

1. Change the Strapi schema or component.
2. Update the host type and response adapter.
3. Add or update the renderer or dashboard field.
4. Add fixture data and a check for the behavior.

Keep one contract in one place. Link to it from other docs instead of copying it.

## Upload policy

Dashboard uploads accept raster JPEG, PNG, WebP, and GIF files only. The validator reads the temporary file, checks magic bytes and decoder metadata, and rejects SVG, polyglots, corrupt data, dimensions over 8,000 by 8,000, or more than 40 million pixels. Each original file is limited to 10 MiB, each Site to 100 MiB, and each user/Site to 20 uploads per rolling minute.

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
