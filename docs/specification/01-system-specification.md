# Marketing Site Builder System Specification

**Status:** Implementation plan with customer-platform slice in progress
**Version:** 0.3
**Date:** 2026-08-03
**Scope:** Multi-tenant public renderer plus authenticated customer dashboard

## 1. Executive summary

The product is a multi-tenant marketing site builder. One Next.js application serves many branded websites. One Strapi backend stores the organization, site, page, marketing content, and media records. A request is resolved from its hostname and path, scoped to one Site, and rendered by a shared page renderer.

The target architecture is:

```text
Visitor or editor request
        |
        v
One Next.js host application
  - canonical host parsing
  - tenant resolution
  - shared page renderer
  - theme and site shell
  - public cache
  - authenticated dashboard BFF
  - private dashboard draft canvas and editing
        |
        v
One Strapi CMS
  Organization
    -> Site
      -> Page
      -> Articles, authors, categories, events
      -> Media and reusable components
```

The important separation is:

```text
Strapi document state       Next.js delivery behavior
----------------------      -------------------------
draft                       private, dynamic, no shared cache
published                   public, cached, tag-revalidated
```

Draft and published content are not two separate Site or Page records. Strapi Draft & Publish owns the content state. Next.js owns the rendering and cache behavior.

## 2. Plan evaluation

The supplied architecture plan is approved as the target direction. It correctly identifies the core scaling model:

- one generic Next.js renderer for every tenant;
- one Organization -> Site -> Page hierarchy;
- tenant resolution from the hostname for independent-looking websites;
- page identity scoped to a Site, not globally by page name;
- Strapi Draft & Publish rather than manually duplicated draft and published entities;
- private authenticated dashboard rendering for editor preview;
- on-demand cached rendering instead of rebuilding every tenant on each deployment;
- webhook-driven cache invalidation after publish.

The plan needs the following corrections before implementation:

| Area | Current repository reality | Specification decision |
| --- | --- | --- |
| Page identity | Pages use `path`, not `slug`. Custom validation normalizes paths and rejects duplicates per Site. | Keep `path` as the routing contract. `/` is the only homepage path. |
| Site identity | Site has a globally unique `slug` and one unique `domain` string. | Use `slug` as the platform tenant key for the first frontend milestone. Evolve domain storage before supporting multiple custom domains. |
| Delivery API | ~~Public CRUD routes exist and are draft-protected, but there is no host-aware delivery endpoint.~~ The dedicated published delivery boundary is implemented; broad public CRUD remains restricted. | Keep public rendering behind the dedicated boundary and out of client-visible secrets. |
| Tenant security | Content records relate to a Site, delivery filters cross-Site relations, and dashboard Membership authorization is implemented. | Treat Site scoping as mandatory in every delivery and dashboard query; add hostile cross-Site relation fixtures before production. |
| Frontend | ~~`host/` is still the default Next.js starter and has no test runner.~~ The CMS-driven renderer, three seeded themes, current blocks, and authenticated customer dashboard are implemented. | Continue with production hardening and richer dashboard editing controls. |
| Preview | Dashboard editors receive a private draft render through an authenticated, no-store endpoint; viewers are denied. | Keep draft preview behind the dashboard session and do not add a public draft query. |
| Cache invalidation | The host exposes a secret-protected, scoped tag revalidation route; CMS publish, unpublish, and delete middleware covers Page, Site, Article, Author, Category, and Event changes. | Add operational replay/event observability before production. |
| Content model | The PDF and schemas already cover the first marketing page blocks, articles, authors, categories, and events. | Preserve the existing model unless an implementation task identifies a concrete contract gap. |

## 3. Goals and non-goals

### 3.1 Goals for the first frontend release

1. Render a published Site homepage and nested pages from Strapi.
2. Resolve the Site from a platform subdomain in production-like environments.
3. Support a local development path form so multiple tenants can be tested without DNS setup.
4. Render all current Page dynamic-zone blocks using shared React components.
5. Apply each Site's brand theme, header, footer, logo, favicon, and SEO metadata.
6. Return safe 404 responses for unknown hosts, unknown Sites, and missing pages.
7. Keep public requests restricted to published content.
8. Provide a secure authenticated dashboard canvas for draft content.
9. Revalidate only the affected cached Site/Page data after publishing.
10. Establish automated tests before expanding the content model or dashboard.

### 3.2 First release content workflow

The public renderer remains CMS-driven, while customer editing happens in the authenticated dashboard:

```text
Viewer / Editor / Admin / Owner
  -> Customer dashboard
    -> Site/Page/theme/SEO/CTA/content data
      -> Draft or Publish
        -> Next.js dashboard canvas or public renderer
```

Strapi Admin remains an internal maintenance surface. The customer dashboard is responsible for authenticated organization selection, page editing, draft preview, and publish/unpublish controls; the CMS remains the source of truth for content state and authorization data.

The first public scope is:

- tenant Site pages;
- the Site shell, themes, navigation, footer, SEO, and media;
- the current Page dynamic-zone blocks;
- CTA links and actions configured in Strapi;
- the seeded Article, Event, Author, and Category data when used by existing feed blocks;
- a dummy/presentation-only Newsletter CTA.

When a new body field, section, CTA property, or content type is needed, the workflow is:

1. update the Strapi schema/component;
2. update the host render-data type and adapter;
3. update or add the relevant renderer;
4. add fixture and acceptance tests;
5. publish through Strapi Admin.

Media selection, Site-level theme/navigation/footer editing, billing, and richer block controls are later work.

### 3.3 Deferred goals

- Billing, usage limits, and richer customer dashboard editing controls.
- Multiple custom domains per Site and automated domain verification.
- Full article detail, category, author, and event route experiences if the first release only needs feeds.
- Template marketplace, reusable page templates, revisions beyond Strapi's document state, scheduled publishing, and localization.
- Tenant-specific custom code execution.
- Per-tenant dedicated deployments or databases.

### 3.4 Non-goals

- Creating a separate Next.js application for each customer.
- Creating separate `SiteDraft` and `SitePublished` content types.
- Allowing the browser to call Strapi with a privileged token.
- Treating an unverified Host header as an authorized tenant.
- Building the dashboard before the public delivery and rendering contracts are stable.

## 4. Terminology

| Term | Meaning |
| --- | --- |
| Organization | The owning customer or internal group. |
| Site | One independently branded website belonging to an Organization. |
| Tenant key | The platform-safe identifier used to address a Site. In the first release this is `Site.slug`. |
| Hostname | The normalized request host without a port, for example `atelier.platform.test`. |
| Page path | The normalized route stored on a Page, for example `/`, `/about`, or `/stories/first-story`. |
| Delivery | Server-side retrieval of public published content for rendering. |
| Dashboard draft | Authenticated retrieval of draft content for an authorized editor. |
| Site shell | Site-level header, footer, theme, logo, favicon, and default SEO. |
| Page renderer | The shared component that maps each Strapi dynamic-zone component to a React block. |
| Public cache | Next.js cached output/data used by anonymous visitors. |
| Revalidation | Targeted invalidation of a cached Site/Page after a content change. |

## 5. Baseline implementation inventory

### 5.1 Repository shape

```text
marketing-site-builder/
├── cms/       Strapi 5.50.1, TypeScript, SQLite by default
├── host/      Next.js 16.2.10, React 19, App Router, Tailwind CSS 4
├── docs/      design record and this specification
└── package.json
```

The root package is an orchestration layer, not an npm workspaces package. `cms/` and `host/` retain separate dependencies and lockfiles.

### 5.2 Implemented CMS baseline

- `Organization` collection: `name`, `slug`, `description`, `sites`.
- `Site` collection: `name`, `slug`, `domain`, site description, media, SEO, theme, navigation, footer, Organization relation, and child content relations.
- `Page` collection: `title`, `path`, `pageType`, Site relation, page SEO, and a dynamic zone of reusable blocks.
- `Article`, `Author`, `Category`, and `Event` collections, each Site-scoped.
- Draft & Publish enabled on Site, Page, Article, Author, Category, and Event.
- Shared components for SEO, links, quotes, sliders, brand themes, header, footer, and footer columns.
- Page document validation that:
  - normalizes a path to a leading slash;
  - removes trailing slashes except for `/`;
  - requires every Page to have a Site;
  - requires the `home` page type to use `/`;
  - prevents non-home pages from using `/`;
  - rejects duplicate paths within the same Site.
- A `reject-draft-status` policy that prevents unauthenticated requests from asking CRUD routes for `status=draft`.
- Marketing seed data for the Atelier, Meridian, and Signal Sites.

### 5.3 Previously planned gaps

- ~~Hostname parsing and tenant resolution in `host/`.~~ Implemented for platform subdomains and the localhost path fallback.
- ~~CMS delivery endpoints designed for rendering.~~ Implemented with the published Site/Page render-data boundary and dashboard delivery endpoints.
- ~~Next.js page routing for tenant pages.~~ Implemented for homepage and nested Page paths.
- ~~Page block React components.~~ Implemented for the current Hero, Article Feed, Event Feed, People Feed, Image Banner, FAQ, and Newsletter blocks.
- ~~Site theme application and metadata generation.~~ Implemented for the Atelier, Meridian, Signal, and safe custom fallback themes, plus SEO/canonical metadata.
- Public preview enable/disable cookie route handlers are intentionally not planned; private dashboard draft rendering is implemented.
- Signed page publish/unpublish revalidation is implemented; broader Site/related-content event coverage remains pending.
- Custom domain records and verification. Still pending.
- Customer membership and dashboard authorization. The first authenticated role-aware dashboard slice is implemented; richer editing and hardening remain.
- ~~Automated tests. The repository currently has no configured test runner.~~ Vitest and Playwright are configured, with CMS-backed M1/M2 verification scripts.

## 6. Target architecture

### 6.1 System context

```mermaid
flowchart TD
  Visitor[Public visitor] --> DNS[DNS / hosting]
  Dashboard[Customer dashboard] --> Host[One Next.js host]
  DNS --> Host[One Next.js host]
  Dashboard --> Host
  Host --> Resolve[Normalize host and resolve Site]
  Resolve --> Fetch[Fetch published or draft render data]
  Fetch --> CMS[One Strapi CMS]
  CMS --> Data[(Organization / Site / Page / content / media)]
  CMS --> Webhook[Publish webhook]
  Webhook --> Revalidate[Next.js revalidation endpoint]
  Revalidate --> Cache[(Tagged public cache)]
```

### 6.2 Application boundaries

#### Next.js host responsibilities

- Accept platform and, later, verified custom-domain requests.
- Normalize the hostname and path.
- Reject unknown or unsafe hostnames before any tenant lookup.
- Resolve the request to one Site.
- Select published delivery for public requests and authorized draft delivery for dashboard requests.
- Render Site shell and Page blocks.
- Generate metadata and canonical URLs.
- Cache public content and invalidate by tags.
- Expose the authenticated dashboard BFF and signed revalidation route.
- Emit structured request, cache, and rendering diagnostics.

#### Strapi responsibilities

- Store and author content.
- Enforce content validation and Draft & Publish state.
- Resolve or accept a Site identity for server-side delivery.
- Enforce Site scope in custom delivery queries.
- Protect draft delivery behind authenticated dashboard membership checks.
- Notify the host revalidation endpoint after CMS publish, unpublish, and delete events; page changes use page tags while Site and related-content changes use Site tags.
- Manage internal administration and schema/content maintenance through Strapi Admin.

#### DNS and hosting responsibilities

- Route the platform root and wildcard subdomains to the host.
- Route verified custom domains to the host in the custom-domain phase.
- Terminate TLS for configured domains.
- Preserve the original hostname to the Next.js request.

### 6.3 Recommended deployment shape

```text
Public domains
  platform.example.com
  *.platform.example.com
  customer-owned domains (later)
          |
          v
Next.js host deployment
          |
          +--> Strapi delivery API
          +--> Media storage/CDN
          +--> Revalidation endpoint

Internal/admin access
  Strapi Admin
  dashboard.example.com (later)
```

The exact hosting provider is intentionally environment-driven. The design requires wildcard subdomain routing and a reliable way to attach custom domains later; the provider selection is an operational decision, not a renderer decision.

## 7. Tenant identity and routing

### 7.1 URL forms

The first release supports these forms:

| Environment | URL form | Example |
| --- | --- | --- |
| Local development | `/{tenantKey}{pagePath}` | `http://localhost:3000/atelier/about` |
| Platform subdomain | `https://{tenantKey}.{rootDomain}{pagePath}` | `https://atelier.platform.example/about` |
| Platform root | `https://{rootDomain}/...` | Platform landing, login, or reserved routes |

Custom domains are designed but deferred until domain verification exists:

```text
https://customer.example/about
https://www.customer.example/about
```

Both a platform subdomain and a verified custom domain must resolve to the same Site document.

### 7.2 Host normalization

The host resolver must:

1. read the incoming host from the trusted framework request;
2. lowercase it;
3. remove a trailing dot;
4. remove the port for local development and comparison;
5. reject empty, malformed, or disallowed hosts;
6. classify the request as platform root, platform subdomain, verified custom domain, local path mode, or unknown;
7. return a canonical Site identity, not just a user-supplied string.

The resolver must never call Strapi with an arbitrary Host header. It may query only a normalized hostname that is either under the configured root domain or present in a verified domain mapping.

### 7.3 Path normalization

The frontend and CMS must use the same path rules:

- empty path resolves to `/`;
- a path always begins with `/`;
- trailing slashes are removed except for `/`;
- repeated slash behavior is defined once and tested; the recommended behavior is to redirect to the normalized form;
- query strings and fragments are not part of the Page identity;
- nested paths are allowed;
- path traversal segments such as `..` are rejected;
- reserved platform paths such as `/api`, `/_next`, and `/dashboard` are never interpreted as Site Page paths.

The stored field remains `Page.path`, because that is the implemented CMS contract. A Page lookup is always:

```text
Site identity + normalized Page.path
```

### 7.4 Request resolution

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next.js
  participant C as Strapi

  B->>N: GET https://atelier.platform.example/about
  N->>N: Normalize host and path
  N->>N: Resolve host to Site identity
  N->>C: Fetch Page where Site = resolved Site and path = /about
  C-->>N: Site shell + published Page data
  N->>N: Render shared shell and blocks
  N-->>B: Cached HTML/RSC response
```

Unknown host, known host with no Site, and known Site with no Page are separate conditions but may all return a public 404 response. Internal diagnostics should preserve the reason.

### 7.5 Proxy versus server resolution

If Next.js Proxy is used, it should perform only cheap request shaping:

```text
Proxy:
  extract host
  normalize host
  reserve platform paths
  rewrite to an internal tenant route

Server component / data layer:
  resolve the real Site
  enforce the allowed Site state
  fetch Page data
  render
```

Proxy must not perform a full Strapi query on every request. The server data layer is the authority for the real Site lookup and Page scope.

## 8. Content model and invariants

### 8.1 Organization

Current fields:

```text
Organization
  name: required string
  slug: required UID
  description: text
  sites: one-to-many Site relation
```

Target behavior:

- An Organization owns one or more Sites.
- Organization `slug` is globally unique.
- Organization is the future authorization boundary for dashboard users.
- Public rendering does not need to expose Organization data beyond what the Site requires.

Future membership fields should not be improvised in the public renderer. A membership design must define the User, Organization, role, status, invitation, and audit behavior together.

### 8.2 Site

Current fields:

```text
Site
  name: required string
  slug: required UID
  domain: unique string, currently one value
  siteDescription: text
  logo: image media
  favicon: image media
  defaultSeo: shared SEO component
  brandTheme: shared Brand Theme component
  navigation: layout Header component
  footer: layout Footer component
  organization: required many-to-one Organization relation
  pages, articles, authors, categories, events: child relations
```

Target identity behavior:

- `slug` is the first-release platform tenant key.
- A Site must belong to exactly one Organization.
- A Site must have a stable canonical host or platform slug before it can be published publicly.
- The current `domain` field is sufficient for one domain during early development, but it is not sufficient for verified platform and custom domain aliases. Before custom domains, replace or extend it with a normalized domain mapping model.

Recommended future domain model:

```text
SiteDomain
  site
  hostname
  kind: platform | custom
  isPrimary
  verificationStatus: pending | verified | rejected
  verificationToken or provider reference
  createdAt / verifiedAt
```

Domain uniqueness is global after normalization. `example.com`, `EXAMPLE.COM`, and `example.com.` must not create three mappings.

### 8.3 Page

Current fields:

```text
Page
  title: required string
  path: required string
  pageType: required enum
    home | landing | listing | about | contact
  site: required Site relation
  seo: shared SEO component
  sections: Page dynamic zone
```

Page invariants:

- Every Page belongs to one Site.
- `/` is reserved for the one homepage per Site.
- `pageType=home` requires `path=/`.
- Non-home page types cannot use `/`.
- A Site cannot have two Pages with the same normalized path.
- A Page lookup always includes the Site scope.
- A Page may be draft-only and therefore absent from public delivery.
- The Page's published version is the only version visible to anonymous traffic.

The existing document-service validation is the current enforcement point. A future database-level constraint may be added if it can safely account for Strapi document versions; until then, the validation must remain covered by integration tests.

### 8.4 Site-scoped content

The current content collections are:

| Collection | Purpose | Required Site scope |
| --- | --- | --- |
| Article | Editorial content used by feeds and future detail routes | Yes |
| Author | People and article authors | Yes |
| Category | Editorial taxonomy | Yes |
| Event | Upcoming events and registration information | Yes |

Cross-Site relations are invalid. An Article from Site A cannot be selected into a Page or feed belonging to Site B. The CMS authoring UX and delivery service should enforce this, and the renderer must fail closed if it receives an invalid relation.

### 8.5 Reusable components and blocks

Current Page blocks:

```text
blocks.hero
blocks.article-feed
blocks.event-feed
blocks.people-feed
blocks.image-banner
blocks.faq-section
blocks.newsletter-cta
```

Current shared/layout components include:

```text
shared.brand-theme
shared.link
shared.quote
shared.seo
shared.slider
layout.header
layout.footer
layout.footer-column
```

Each block has a stable `__component` discriminator. The host maps that discriminator to one renderer component. Adding a CMS block is not complete until the host mapping, fixture, empty/error state, accessibility behavior, and tests are added.

## 9. Delivery API contract

### 9.1 Principles

- Separate delivery from authoring CRUD.
- Public delivery always forces `published` status.
- Dashboard draft delivery always forces `draft` status and requires the authenticated editor context.
- Every Page query includes a concrete Site scope.
- The host receives only the populated data required to render the page.
- Privileged tokens are used only in server-side Next.js or trusted service-to-service calls.
- The browser never decides the Site by sending an arbitrary `siteId` without host/session validation.

### 9.2 Recommended semantic endpoints

The exact Strapi route naming can be finalized during implementation, but the behavior must match this contract:

```text
GET /api/delivery/render
  Input: normalized hostname or trusted Site key, normalized path
  State: published only
  Auth: server-side public delivery token, or tightly scoped public permission
  Output: Site shell + Page + required related content + cache metadata

GET /api/dashboard/organizations/:organizationSlug/sites/:siteSlug/pages/:pageDocumentId/render?status=draft
  Input: authorized Organization/Site/Page identity
  State: draft only when requested by an editor/admin/owner
  Auth: encrypted dashboard session bridged to CMS authorization
  Output: Site shell + draft Page + draft related content; private/no-store/noindex

POST /api/revalidation (Next.js)
  Input: signed/secret-protected publish event
  Effect: invalidate affected cache tags
```

For the first implementation, the delivery query may be keyed by `siteSlug + path` after the host has been normalized. Once custom domains exist, a host-oriented resolver endpoint or a `SiteDomain` lookup is required.

### 9.3 Delivery response shape

The host should consume a stable application-level shape even if Strapi's REST response shape changes:

```ts
type RenderData = {
  site: {
    documentId: string;
    slug: string;
    name: string;
    canonicalHost: string;
    logo?: MediaAsset;
    favicon?: MediaAsset;
    defaultSeo?: Seo;
    brandTheme?: BrandTheme;
    navigation?: Header;
    footer?: Footer;
  };
  page: {
    documentId: string;
    title: string;
    path: string;
    pageType: PageType;
    seo?: Seo;
    sections: PageSection[];
  };
  cache: {
    siteTag: string;
    pageTag: string;
    relatedTags: string[];
  };
};
```

This type is a contract description, not an instruction to add code during the documentation phase.

### 9.4 Query scope requirements

All delivery queries must follow this shape conceptually:

```text
resolve hostname -> one Site
find Page where Site = that Site and path = normalized path
populate only allowed Page blocks and Site-scoped relations
return 404 when no matching published Page exists
```

The delivery service must not:

- query Page by path alone;
- return all Sites or all Organizations to a public visitor;
- accept `status=draft` from a public request;
- trust a client-provided Organization ID as proof of access;
- populate a relation from a different Site;
- expose internal numeric database IDs when a Strapi document identity is sufficient.

## 10. Rendering system

### 10.1 Target host structure

```text
host/
├── app/
│   ├── (platform)/             reserved platform pages
│   ├── (sites)/[tenant]/       route group for the internal tenant route
│   │   └── [[...path]]/page.tsx
│   └── api/
│       ├── dashboard/[...path]/route.ts
│       └── revalidation/route.ts
├── components/
│   ├── site-shell/
│   ├── page-builder/
│   └── blocks/
├── lib/
│   ├── tenants/
│   ├── delivery/
│   ├── dashboard/
│   ├── cache/
│   └── theme/
└── proxy.ts                    if request rewriting is needed
```

The internal route name is an implementation detail. The browser must keep the customer's visible hostname and path.

### 10.2 Page renderer contract

The renderer receives a validated Page and renders sections in the order supplied by Strapi:

```text
Page.sections[0] -> block renderer 0
Page.sections[1] -> block renderer 1
...
```

Requirements:

- Preserve CMS ordering.
- Use a stable key derived from the component identity and position/document identity.
- Map every supported `__component` value explicitly.
- Provide a development-visible error for unsupported block types.
- In production, fail closed for an unsupported block without exposing stack traces or raw CMS payloads.
- Keep block components presentational; data fetching belongs in the delivery layer unless a block's documented behavior requires a server-side query.
- Keep Site shell outside the dynamic zone so header/footer behavior is consistent across Pages.

### 10.3 Block requirements

| Block | Minimum renderer behavior |
| --- | --- |
| Hero | Render variant, copy, slides, media, article links, CTAs, optional metric; provide accessible slide controls if interactive. |
| Article feed | Render manual/latest/category source, featured item, list/grid/carousel layout, limits, metadata toggles, empty state, and Site-scoped links. |
| Event feed | Render list/tiles layout, dates/status/location/registration state, limit, and empty state. |
| People feed | Render people, avatar, optional coverage, layout, limit, and empty state. |
| Image banner | Render media, overlay, variant, CTA, and readable text contrast. |
| FAQ section | Render repeatable question/answer items with keyboard-accessible disclosure behavior. |
| Newsletter CTA | Render form presentation, privacy text, success copy, and a documented submission boundary; do not imply a working subscription integration until one exists. |

### 10.4 Site shell and theme

The Site shell applies:

- brand theme color tokens as CSS variables;
- approved font mappings from the CMS enum;
- radius style mapping;
- logo and favicon;
- navigation and footer links;
- default SEO fallback.

The host must validate or sanitize CMS-provided style values. Arbitrary CSS injection, unbounded external font URLs, and unsafe link protocols are not allowed.

Theme behavior must be deterministic when a field is absent:

```text
missing theme -> platform default theme
missing page SEO -> site default SEO
missing site logo -> no logo or platform-safe fallback
missing navigation/footer -> render the documented minimal shell
```

### 10.5 SEO and metadata

For each Site Page, generate:

- `<title>` from Page SEO, then Site default SEO, then Page title/Site name fallback;
- meta description using the same fallback order;
- Open Graph title, description, and image;
- canonical URL using the verified/canonical Site host and normalized path;
- favicon when configured;
- robots behavior appropriate to published public pages;
- `noindex` for dashboard HTML/API responses and other non-public platform routes.

Do not allow preview URLs or draft content to become publicly indexable.

## 11. Published, draft, and preview behavior

### 11.1 State matrix

| Request context | CMS state | Next.js caching | Publicly indexable |
| --- | --- | --- | --- |
| Anonymous Site request | Published | Cached/tagged | Yes, if Page SEO/robots allows |
| Editor preview | Draft | Dynamic/no shared public cache | No |
| Unauthenticated draft request | Not available | Not applicable | No |
| Platform dashboard request | Draft or published by permission | Session/private | No |
| Strapi Admin request | CMS-managed | Not rendered by host | No |

### 11.2 Dashboard draft flow

The dashboard draft flow must:

1. require the encrypted dashboard session;
2. authorize the requested Organization, Site, Page, and role on the CMS side;
3. force `status=draft` inside the private dashboard render contract;
4. return `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow` through the host dashboard proxy;
5. render the response in the editor's Live draft preview canvas;
6. keep the public tenant route published-only and label its separate toolbar link `Open published`;
7. avoid public Draft Mode cookies, public preview redirects, and public draft URLs.

### 11.3 Preview content

Dashboard draft delivery uses a private path that forces draft state. It must not pass `?status=draft` through the public rendering route. Dashboard requests use `cache: no-store` or an equivalent private cache strategy so one editor's draft cannot leak into the anonymous public cache.

### 11.4 Publish flow

```mermaid
sequenceDiagram
  participant E as Editor
  participant S as Strapi
  participant H as Next.js webhook
  participant K as Next.js cache
  participant V as Visitor

  E->>S: Edit draft
  E->>H: Open editor
  H->>S: Fetch authorized draft render data
  S-->>H: Draft Site/Page
  H-->>E: Live draft canvas
  E->>S: Publish Page or related content
  S->>H: Signed publish event
  H->>K: Invalidate affected tags
  V->>K: Request public Page
  K-->>V: Newly rendered published content
```

## 12. Caching and revalidation

### 12.1 Recommended caching strategy

Use on-demand cached rendering. Do not enumerate every tenant Page at build time.

```text
First public request
  -> fetch published render data
  -> render
  -> store/cache result by Site/Page tags

Later request
  -> serve cached result

Publish event
  -> invalidate affected tags
  -> next request regenerates
```

This scales better than rebuilding every tenant Page on each deployment.

### 12.2 Tag vocabulary

Use stable tags based on the canonical Site slug, locale, and normalized Page path:

```text
site:{siteSlug}
site:{siteSlug}:{locale}
site-page:{siteSlug}:{locale}:{normalizedPath}
```

Page invalidation targets one localized Page tag. Site-level changes invalidate the two localized Site tags, which are attached to every cached delivery response for that Site.

### 12.3 Dependency invalidation

Pages can depend on Articles, Authors, Categories, Events, and media through block relations. The webhook mapping must account for this.

Recommended first safe policy:

- Page publish/update -> invalidate that Page and Site shell tags.
- Site publish/update -> invalidate the whole Site.
- Article/Author/Category/Event publish/update -> invalidate the owning Site, or a known reverse-dependency set if the delivery layer provides it.
- Media changes -> invalidate the owning Site or related content tags.

Site-wide invalidation is acceptable for the first milestone if it is observable and correct. Reverse-dependency optimization is a later performance task.

### 12.4 Revalidation security and idempotency

- Require a dedicated webhook secret or signature.
- Validate event type, content type, Site identity, and path where present.
- Treat duplicate events as safe and idempotent.
- Do not accept arbitrary cache tags from the webhook body without server-side validation.
- Return a stable response for valid duplicate events.
- Log a correlation ID, event ID, affected Site, affected Page, and invalidation result.

## 13. Access control and tenant isolation

### 13.1 Four access classes

| Class | Can view public content | Can view drafts | Can manage content |
| --- | --- | --- | --- |
| Visitor | Published for resolved Site | No | No |
| Dashboard editor | Published and authorized draft | Authorized Sites only | Not through public renderer |
| Dashboard user | Published and authorized private data | Viewer: published only; Editor/Admin/Owner: authorized drafts | According to Organization membership and role |
| Strapi administrator | CMS-controlled | CMS-controlled | Internal/admin policy |

### 13.2 Dashboard authorization target

When a dashboard is introduced, the target model is:

```text
User
  -> Membership
    -> Organization
      -> Site
        -> Page/content
```

Implemented initial roles:

```text
owner | admin | editor | viewer
```

The current role contract is:

- Viewer: read published content inside the dashboard only.
- Editor: read and modify drafts, view the private draft canvas, publish, and unpublish.
- Admin/Owner: all Editor permissions plus Organization membership management; Owner is the highest membership authority.

Authorization checks must derive the Organization from the requested resource and compare it with the authenticated user's membership. Never trust an `organizationId` supplied by the browser as proof of access.

### 13.3 Cross-tenant safety rules

- Every private query must include a verified Organization or Site scope.
- Every public Page query must include the resolved Site.
- Related content must be verified as belonging to the same Site.
- Draft delivery is never available through a public route.
- Domain mappings must resolve to exactly one verified Site.
- Unknown tenants and unauthorized tenants should not reveal whether another tenant's record exists; use safe 404/403 behavior according to the boundary.

## 14. Security requirements

### 14.1 Secrets and tokens

Server-only environment values should include equivalents of:

```text
STRAPI_URL
STRAPI_PUBLIC_READ_TOKEN
STRAPI_WEBHOOK_SECRET
ROOT_DOMAIN
DASHBOARD_SESSION_SECRET
RESEND_API_KEY
HOST_REVALIDATE_URL
REVALIDATE_SECRET
```

Names can change, but the separation of public delivery, preview, and webhook credentials must remain.

Never expose Strapi tokens through rendered props, client bundles, public JSON, logs, or browser requests.

### 14.2 Host and redirect security

- Allow only the configured root domain, localhost development hosts, and verified custom domains.
- Reject hostnames containing unexpected ports outside development.
- Do not build a redirect destination directly from a query parameter.
- Canonical redirects must be constructed from a trusted Site record.
- Preserve the Site boundary through rewrites.

### 14.3 CMS input safety

- Sanitize or validate HTML/rich text according to the chosen rendering policy.
- Allow only safe link protocols such as `https`, `http`, `mailto`, and approved relative paths.
- Avoid injecting raw CMS values into CSS without validation.
- Use safe media URLs and configured image domains.
- Render unknown component values safely.

### 14.4 Webhooks

- Authenticate every revalidation webhook.
- Prefer signed payloads or a high-entropy secret over obscurity.
- Add replay protection if the provider supplies event IDs/timestamps.
- Rate-limit or otherwise protect authentication and webhook endpoints; apply equivalent controls if a public preview contract is introduced later.
- Do not include secrets in query strings when headers or signed bodies are available.

## 15. Error handling and observability

### 15.1 Public response behavior

| Condition | Public behavior | Internal diagnostic |
| --- | --- | --- |
| Platform root | Render reserved platform route | `platform_root` |
| Unknown host | Safe 404 | `unknown_host` |
| Host maps to missing Site | Safe 404 | `site_not_found` |
| Site has no Page at path | Safe 404 | `page_not_found` |
| CMS unavailable | Safe error page or 503 policy | `delivery_unavailable` |
| Invalid CMS payload | Safe error boundary | `invalid_render_data` |
| Unsupported block | Omit/fallback according to policy | `unsupported_block` |
| Dashboard draft unauthorized | 401/403 without content | `dashboard_draft_denied` |

### 15.2 Structured diagnostics

Every delivery request should be traceable by:

```text
requestId
hostname
resolvedSiteDocumentId
normalizedPath
mode: public | dashboard-draft
cache: hit | miss | bypass
cmsStatus
renderDurationMs
```

Do not log tokens, cookies, full draft payloads, or sensitive user data.

### 15.3 Health and operational checks

The production deployment should have:

- host health check;
- CMS reachability check from the host;
- media reachability check where practical;
- webhook failure monitoring;
- cache invalidation metrics;
- error-rate and latency monitoring by Site-independent dimensions;
- database backup and restore procedure;
- documented environment variable validation.

## 16. Performance, accessibility, and SEO quality targets

### 16.1 Performance

- Public published requests should be cacheable and avoid per-request CMS calls after cache warm-up.
- Images must use responsive dimensions, appropriate formats, lazy loading for below-the-fold media, and priority only for the primary visual.
- The renderer should not load block code that is not present on the Page where the framework allows it.
- Avoid build-time enumeration of all tenant paths.
- Measure cold and warm request latency separately.

### 16.2 Accessibility

- Keyboard navigation for all interactive controls.
- Visible focus states.
- Correct heading hierarchy.
- Meaningful alternative text for media.
- Form labels and error messages.
- Disclosure and carousel controls with accessible names and state.
- Sufficient color contrast across every supported theme preset.
- Reduced-motion behavior for animated blocks.

### 16.3 SEO

- Stable canonical URLs.
- No dashboard draft indexing.
- Metadata fallback behavior tested when Page SEO is absent.
- Open Graph image handling tested with and without media.
- Public 404 responses must not look like successful Pages to crawlers.

## 17. Environments and configuration

### 17.1 Local development

Local development must be able to render at least two Sites without DNS setup. Recommended options:

- path mode: `localhost:3000/{siteSlug}{path}`;
- hosts-file or local wildcard domain mode for proxy testing;
- a documented `ROOT_DOMAIN` value for production-like host parsing.

The local mode must use the same Site and Page lookup semantics as production after the tenant key has been extracted.

### 17.2 Staging

Staging should include:

- a non-production root domain;
- at least two seeded Sites;
- a wildcard subdomain;
- separate dashboard session and webhook secrets;
- representative draft and published records;
- test custom domain mapping once that feature exists.

### 17.3 Production

Production must not use SQLite for a growing multi-tenant installation without an explicit capacity decision. The current CMS configuration supports PostgreSQL/MySQL alternatives; the final deployment must choose, provision, back up, and monitor the production database.

### 17.4 Proposed Vercel deployment split

The likely deployment shape is:

```text
Vercel
  -> Next.js host/frontend

Separate persistent host or Strapi Cloud
  -> Strapi CMS/Admin/API
  -> CMS database
  -> uploaded media storage
```

Vercel automatically provides a `vercel.app` deployment URL, which is useful for testing. The platform tenant URL pattern needs a domain controlled by the project, for example:

```text
ROOT_DOMAIN = sites.example.com
atelier.sites.example.com
meridian.sites.example.com
```

To make arbitrary tenant subdomains work, the chosen Vercel project must be configured with a wildcard domain such as `*.sites.example.com`, and the domain's DNS/nameserver setup must be completed. Vercel's current documentation explains that wildcard domains use the nameservers method so Vercel can provision and renew wildcard certificates: [Vercel wildcard domains](https://vercel.com/docs/domains/working-with-domains) and [Vercel custom domain setup](https://vercel.com/docs/domains/working-with-domains/add-a-domain).

This is what “the hosting provider owns wildcard/custom-domain TLS” means: the provider receives HTTPS requests for the domain and provisions the certificates that make `atelier.sites.example.com` secure. The application still resolves the hostname to a Site; the provider handles DNS/TLS termination.

The first release does not need customer-owned domains. It needs only a stable platform root domain before real wildcard subdomain testing. Until then, local path mode and the Vercel deployment URL are sufficient for development.

SQLite remains appropriate for local development and early CMS validation. Before production traffic depends on durable writes, multiple CMS instances, automated backups, or serverless/ephemeral hosting, move Strapi to persistent hosting and migrate to PostgreSQL or another explicitly supported production database. Do not place the CMS SQLite file in a Vercel Function filesystem and assume it is durable; Vercel recommends external persistent storage for runtime writes: [Vercel file storage guidance](https://vercel.com/kb/guide/how-can-i-use-files-in-serverless-functions).

## 18. Future custom domains

Custom domains are a product feature, not just a routing branch. The implementation must include:

1. domain entry and normalization;
2. ownership verification;
3. DNS instructions and status;
4. TLS provisioning through the hosting provider;
5. primary/canonical domain selection;
6. safe fallback to the platform subdomain;
7. removal and reassignment rules;
8. cache invalidation for domain mappings;
9. prevention of domain takeover after disconnect.

Do not treat the current single `Site.domain` text field as complete custom-domain support.

## 19. Definition of done for the platform foundation

The public renderer foundation is complete when all of the following are true:

- Two different Sites render different published content from one host deployment.
- The same Page path can exist on two Sites without collision.
- `/` resolves to each Site's homepage.
- A nested Page resolves only under its owning Site.
- An anonymous request cannot receive draft content.
- The authenticated dashboard canvas renders draft content without poisoning public cache.
- Publishing a Page invalidates the affected public result.
- Site-level changes invalidate the shell on all affected Pages.
- Every current CMS block either renders or is explicitly marked unsupported with a tracked task.
- Theme, navigation, footer, media, SEO, and 404 behavior are covered by tests.
- Privileged credentials remain server-side.
- The test suite and lint/build checks pass in a clean checkout.

## 20. Remaining open questions to confirm

The first tenant URL and initial editing surface are now confirmed. These remaining questions do not block the published delivery slice, but they affect later sequencing and final interfaces:

1. What is the production root domain for platform subdomains, or should it remain environment-only for now?
2. Are Article, Author, Category, and Event detail routes part of the first public release, or are feed blocks enough initially?
3. Should the newsletter CTA be presentation-only for now, or does it need a real subscription provider and consent workflow?
4. Which hosting provider will terminate wildcard/custom-domain TLS and receive revalidation webhooks?
