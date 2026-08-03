# Implementation Contract Freeze

**Status:** In progress - product and dashboard authorization choices confirmed; production hosting details remain open
**Date:** 2026-07-20
**Purpose:** Freeze the contracts needed before implementing the first published tenant-rendering slice.

## 1. Confirmed product decisions

| Contract | Decision |
| --- | --- |
| Initial tenant URL | Platform subdomains in production-like environments. |
| Local development | Path-based tenant fallback. |
| Public content state | Published content only. |
| Editing surface | Authenticated customer dashboard for customer workflows; Strapi Admin remains internal CMS maintenance. |
| Customer dashboard | Invite-only dashboard with Organization-scoped memberships, published/draft views, draft editing, preview, and publish/unpublish. |
| Auth provider | Strapi Users & Permissions with a server-side Next.js session bridge. |
| Role matrix | Viewer reads published dashboard content; Editor can read/modify/preview drafts and publish/unpublish; Admin/Owner add management permissions. |
| First content scope | CMS-driven tenant Pages, Site shell, themes, SEO, media, existing blocks, and CTAs. |
| Newsletter | Dummy/presentation-only CTA. |
| Test stack | Vitest for unit/integration/component tests and Playwright for browser E2E. |
| Root domain | Environment variable until a domain is selected. |
| Early CMS database | SQLite for local and early validation, with a production migration gate. |

## 1.1 Visual fidelity contract

The Atelier reference in `design/figma-design/src/App.tsx` and `design/figma-design/src/index.css` is the source of truth for the Atelier renderer. The host must reproduce the reference composition and measurements before introducing stylistic improvements or alternate layout decisions.

The current visual acceptance anchors are:

- fixed 73px translucent navigation with blur and a divider;
- full-viewport hero with a 580px minimum height, reference overlay gradients, rounded CTA, and circular previous/next controls;
- 1152px maximum content width with 32px mobile gutters;
- 520px full-bleed image banner, not a constrained content-width card;
- overlay featured story and 72px compact In Depth cards;
- dark full-width contributors section;
- two-column FAQ and split dark/terracotta newsletter CTA;
- dark four-column footer treatment.

Any deviation from these anchors is a design decision that must be recorded before implementation.

## 2. URL contract

### 2.1 Local development

Local development should use the same host-based shape as production whenever possible:

```text
http://atelier.localhost:3000/
  -> Site: atelier
  -> Page path: /

http://atelier.localhost:3000/about
  -> Site: atelier
  -> Page path: /about
```

The `.localhost` hostname is the preferred development shape because it exercises the same tenant-from-host logic as production. A path-based fallback remains available for environments that cannot resolve local wildcard hostnames:

```text
http://localhost:3000/atelier
  -> Site: atelier
  -> Page path: /

http://localhost:3000/atelier/about
  -> Site: atelier
  -> Page path: /about
```

The frontend must use the same Page path normalization rules as the CMS in both modes:

- `/` is the homepage;
- missing Page path after the Site slug means `/`;
- non-root trailing slashes are removed or redirected consistently;
- query strings and fragments are not part of Page identity;
- `..`, reserved platform paths, and malformed paths are rejected safely.

### 2.2 Production-like platform subdomains

The hostname identifies the Site and the pathname identifies the Page:

```text
https://atelier.{ROOT_DOMAIN}/
  -> Site: atelier
  -> Page path: /

https://atelier.{ROOT_DOMAIN}/about
  -> Site: atelier
  -> Page path: /about
```

The browser keeps this visible URL. Any internal rewrite is an implementation detail.

### 2.3 Reserved routes

These are host-level routes and must not be interpreted as Site Page paths:

```text
/api
/_next
/dashboard
/login
```

The exact reserved list may expand as platform routes are added.

## 3. Site resolution contract

The host resolves a request in this order:

```text
request host/path
  -> normalize host/path
  -> extract Site slug from local path or platform subdomain
  -> resolve one Site
  -> fetch one Page scoped to that Site and normalized path
  -> render Site shell + Page sections
```

The frontend must not fetch a Page by path alone. The required lookup identity is:

```text
Site.slug + Page.path
```

The resolved Site record, not a raw browser parameter, is the authority for downstream content queries.

## 4. Public delivery contract

### 4.1 Boundary

The first implementation should use a dedicated delivery service/endpoint rather than broad public CRUD queries.

Recommended semantic contract:

```text
GET /api/delivery/sites/:siteSlug/page?path=/about
```

The route is called by the Next.js server with a server-only credential. The browser does not call Strapi directly.

The public delivery boundary must:

- force `status=published` internally;
- ignore or reject caller-controlled draft status;
- scope the Page to the resolved Site;
- populate only data required by the renderer;
- reject or omit cross-Site related content;
- return a stable render-data shape;
- return 404 for an unknown Site or missing published Page;
- return a controlled 5xx response when Strapi is unavailable.

### 4.2 Homepage and Page population contract

The delivery route must return enough populated data for the Site shell and Page renderer in one render-data response. Do not rely on a shallow relation response and do not make each block independently query Strapi during the first implementation.

The first explicit populate allowlist is:

```text
Site
  logo
  favicon
  defaultSeo
    shareImage
  brandTheme
  navigation
    links
    primaryAction
    secondaryAction
  footer
    columns
      links
    legalLinks

Page
  seo
    shareImage
  sections
    blocks.hero
      slides
        image
        article
      primaryCta
      secondaryCta
    blocks.article-feed
      articles
        cover
        author
          avatar
        category
      featuredArticle
        cover
        author
          avatar
        category
      category
      seeAllLink
    blocks.event-feed
      events
        cover
      seeAllLink
    blocks.people-feed
      people
        avatar
      seeAllLink
    blocks.image-banner
      image
      link
    blocks.faq-section
      items
    blocks.newsletter-cta
      quote
```

The exact Strapi REST `populate` syntax belongs in the CMS implementation task, but the returned data must cover this complete relationship graph. The route may populate additional safe fields if required by a renderer, but it must not expose unrelated tenant data.

Article body blocks are not required for homepage cards. If an Article detail route is added later, it will define its own deeper population contract for `body`, `shared.quote`, and `shared.slider`.

### 4.3 Render-data response

The host should consume an application-level shape similar to:

```ts
type RenderData = {
  site: SiteRenderData;
  page: PageRenderData;
  cache: {
    siteTag: string;
    pageTag: string;
    relatedTags: string[];
  };
};
```

The host may adapt Strapi's REST envelope internally, but block components should not depend on raw Strapi response nesting.

### 4.4 Public state rules

```text
anonymous request -> published Site/Page/content only
dashboard request -> authorized draft content through the private dashboard contract
```

The public boundary remains published-only. Draft rendering is an authenticated dashboard concern and is displayed in the editor canvas; no public Draft Mode cookie or preview URL is part of the contract.

## 5. Editing contract

For the initial release:

```text
Customer dashboard / Strapi Admin
  -> create/update Site, Page, blocks, CTAs, theme, SEO, and content
  -> private dashboard canvas
  -> publish
  -> webhook to host
  -> public cache revalidation
```

The host is read-only with respect to Strapi. If the CMS gains a new field, the implementation must update the host type/adapter/renderer and tests before that field is considered supported.

### 5.1 Draft and publish behavior

The customer dashboard is the primary editing surface for the current slice, with Strapi Admin retained for internal maintenance. Updating an existing draft must preserve its Site relation and normalize populated content relations to Site-scoped IDs; publishing a valid Page must succeed without requiring the editor to reselect the Site. Invalid Page data must return a Strapi validation response with an actionable message, not a generic server error. Public delivery continues to return the previously published version until the editor publishes.

## 6. Test contract

### Unit and integration

Vitest will cover:

- host and path normalization;
- Site resolution;
- public delivery query construction;
- published-only enforcement;
- response mapping;
- cache tag mapping;
- theme and block mapping;
- CMS delivery error handling.

### Browser E2E

Playwright will cover:

- two Sites rendered by one host;
- homepage and nested Page resolution;
- same Page path on different Sites;
- missing Site/Page 404 behavior;
- published content visibility;
- later preview and publish/revalidation flows.

## 7. Cache and webhook contract

### 7.1 Public cache

Public render data is cacheable. The initial tag vocabulary is:

```text
site:{siteDocumentId}
site-page:{siteDocumentId}:{normalizedPath}
content:{contentType}:{documentId}
```

Recommended first invalidation policy:

| Change | Invalidate |
| --- | --- |
| Page publish/update | The affected Page and Site shell tags |
| Site publish/update | The entire Site |
| Article/Author/Category/Event publish/update | The owning Site, until reverse dependencies exist |
| Media change | The owning Site or related content scope |

### 7.2 Revalidation webhook

The Next.js host will expose a protected endpoint such as:

```text
POST /api/revalidation
```

The webhook must be authenticated and should carry or allow the host to derive:

```text
eventId
eventType
contentType
documentId
siteDocumentId
pagePath (when known)
```

The handler must be idempotent: receiving the same event twice must not create incorrect cache state.

### 7.3 Webhook failure behavior

Webhook invalidation is the primary freshness mechanism. A fallback freshness window is still needed in case a webhook is delayed or lost. The recommended initial fallback is a short revalidation window, such as 300 seconds, combined with monitoring and a manual revalidation path.

This fallback is a product/operations choice because:

- shorter windows reduce stale content but increase CMS traffic;
- longer windows reduce traffic but allow published changes to remain stale longer;
- webhook delivery should eventually make the normal path near-immediate.

## 8. Decisions still required before code

These are the only contract questions that materially affect the first implementation:

### Q1. Local hostname shape

Recommended and now recorded as the default:

```text
atelier.localhost:3000/ -> homepage
atelier.localhost:3000/about -> /about
```

This exercises the same host-based tenant resolution as production. The path-based form remains a fallback for environments where `.localhost` resolution is unavailable.

### Q2. Delivery endpoint shape and population

Recommended:

```text
GET /api/delivery/sites/:siteSlug/page?path=/about
```

This is easy to test now and can later be extended with hostname/domain resolution without changing the Page renderer. The endpoint must implement the explicit Site shell and Page block population contract above, including nested media, CTA, navigation, footer, and feed relations. This is now accepted.

### Q3. Fallback cache window - confirmed

Confirmed policy:

```text
local development -> no cache or a very short cache
staging            -> 60 seconds
production         -> 300 seconds
```

This is not the normal publish delay; a successful webhook should invalidate immediately. It is only a safety net. Confirm 300 seconds, or choose a different window.

Example with a 300-second fallback:

```text
10:00  Public Page is cached.
10:01  Editor publishes a change.
10:01  Webhook succeeds -> cache is invalidated immediately.
```

If the webhook is lost:

```text
10:01  Editor publishes a change, but the webhook is not received.
10:01-15:01  Existing cached content may continue to be served.
15:01  The next request refreshes from Strapi according to the cache policy.
```

The tradeoff is simple:

- 60 seconds means fresher recovery but more CMS requests;
- 300 seconds means fewer CMS requests but potentially up to five minutes of stale content after a webhook failure;
- a successful webhook should make either setting near-immediate in the normal case.

This keeps local content changes easy to test, makes staging changes recover quickly if a webhook is missed, and protects production CMS load.

### Q4. Strapi hosting for staging

Deferred for now. Vercel is proposed for Next.js, not necessarily Strapi. Before staging, choose one persistent CMS host, such as Strapi Cloud or another Node-capable host with durable media and database storage. This does not block local implementation or the first local delivery slice.

## 9. Design reference source

The repository will include a root-level `design/` folder containing the visual references for the frontend. Once present, it becomes part of the implementation workflow:

```text
design reference
  -> identify page/section intent
  -> map to CMS block and fields
  -> identify missing CMS fields/components
  -> implement renderer and theme behavior
  -> verify against the reference
```

Design files should be referenced by name from the relevant implementation task or decision when a design requires a new block, field, variant, or interaction.
