# Decision Log

This log records decisions that shape the implementation. A decision may be confirmed or changed without rewriting historical discussion; update the status and add a note when it changes.

## Accepted design decisions

| ID | Decision | Rationale | Status |
| --- | --- | --- | --- |
| ADR-001 | Use one Next.js application for all tenant websites. | Shared renderer, shared fixes, shared deployment, and tenant differences represented as data and theme. | Accepted |
| ADR-002 | Use one Strapi backend with `Organization -> Site -> Page` ownership. | Matches the implemented CMS and the product's multi-tenant scope. | Accepted |
| ADR-003 | Use `Page.path` as the route identity. | The CMS already stores paths and validates normalization, homepage rules, and per-Site uniqueness. | Accepted |
| ADR-004 | Keep Strapi Draft & Publish as the source of draft/published state. | Avoids duplicated Site/Page records and uses Strapi's document model. | Accepted |
| ADR-005 | Use published cached delivery for anonymous traffic and dynamic draft preview for editors. | Separates visitor performance from editor freshness. | Accepted |
| ADR-006 | Use targeted on-demand revalidation rather than rebuilding every tenant Page on every publish or deploy. | Avoids build-time enumeration and scales with tenant count. | Accepted |
| ADR-007 | Resolve the real Site on the server, even if Proxy rewrites the request. | Proxy should be cheap; delivery and authorization require the actual Site record. | Accepted |
| ADR-008 | Treat Site scope as mandatory for Page and related content queries. | Prevents cross-tenant content leakage and duplicate-path ambiguity. | Accepted |
| ADR-009 | Keep privileged Strapi credentials server-side. | The browser is an untrusted client and must never receive delivery, preview, or webhook secrets. | Accepted |
| ADR-010 | Start the frontend milestone with platform subdomains and prefer the same host-based shape locally using `{siteSlug}.localhost`, with path mode as a fallback. | Exercises production-like tenant resolution locally without making DNS/domain verification a prerequisite. | Accepted - confirmed 2026-07-20 |
| ADR-011 | Use Strapi Admin as the initial editing surface and defer a separate customer dashboard until delivery, rendering, preview, and publish contracts are stable. | A dashboard depends on the authorization and mutation contracts that are not in the current CMS baseline. | Superseded by ADR-024 through ADR-027 |
| ADR-012 | Prefer a dedicated delivery boundary over exposing broad Strapi CRUD routes to the public host. | The delivery boundary can force status, enforce Site scope, control population, and return a stable render contract. | Proposed default |
| ADR-013 | The first release is CMS-driven: Strapi Admin is the only editing surface, and the host renders Site Pages, existing blocks, themes, SEO, media, and CTAs. | This delivers the public tenant experience before introducing dashboard mutations and authorization. | Public-renderer baseline; customer editing is now provided by ADR-024 through ADR-027 |
| ADR-014 | The first release does not include Article/Event/Author/Category detail routes unless a concrete Page flow requires them. | Current content is initially consumed by Page feed blocks; detail experiences can be added as separate frontend routes later. | Accepted - confirmed 2026-07-20 |
| ADR-015 | The Newsletter CTA is a dummy/presentation-only component in the first release. | No sending provider, consent workflow, or subscription storage has been selected. | Accepted - confirmed 2026-07-20 |
| ADR-016 | Keep SQLite for local and early CMS work, with a migration gate before durable production operation. | SQLite is convenient for the current starter, but production durability, concurrent writes, backups, and multiple CMS instances need a persistent production database. | Accepted with production caveat - confirmed 2026-07-20 |
| ADR-017 | Vercel is the proposed host for the Next.js frontend; the root domain and Strapi hosting remain undecided. | Vercel can serve the host and manage project domains, while Strapi needs separate persistent hosting and storage. | Proposed - confirmed direction 2026-07-20 |
| ADR-018 | Use `GET /api/delivery/sites/:siteSlug/page?path=/about` as the first public delivery contract. | It is straightforward to test now and keeps Site resolution explicit before custom-domain resolution exists. | Accepted - confirmed 2026-07-20 |
| ADR-019 | The delivery route must explicitly populate the complete Site shell and Page block graph required by the homepage renderer. | A single render-data response avoids block-by-block CMS calls and prevents missing nested media, CTA, navigation, footer, and feed data. | Accepted - confirmed 2026-07-20 |
| ADR-020 | Use no/very-short cache locally, 60 seconds in staging, and 300 seconds in production as the fallback freshness windows when webhook invalidation is missed. | Webhooks remain the primary immediate invalidation path; environment-specific fallback windows balance development freshness, staging recovery, and production CMS load. | Accepted - confirmed 2026-07-20 |
| ADR-021 | Treat the root `design/` folder as an implementation reference source. | The frontend must map visual references to CMS blocks, fields, variants, and tests before implementation. | Accepted - confirmed 2026-07-20 |
| ADR-022 | Treat the Atelier reference composition as pixel-accuracy acceptance criteria, not inspiration for an improved alternative. | The CMS renderer must reproduce the agreed design system; layout changes require an explicit design decision. | Accepted - confirmed 2026-07-20 |
| ADR-023 | Resolve the existing draft Page and its Site relation from the persistent draft row during validation. | Strapi's draft/publish document flow can omit the relation from an update payload; validation must not reject a valid existing Page or produce a generic 500. | Accepted - confirmed 2026-07-20 |
| ADR-024 | Use Strapi Users & Permissions as the dashboard identity provider, bridged through an encrypted Next.js HttpOnly session cookie. | It keeps customer identity and password handling inside the existing CMS, while keeping Strapi JWT/refresh tokens out of the browser JavaScript surface. | Accepted - confirmed 2026-07-29 |
| ADR-025 | Use invite-only onboarding with email/password acceptance; send invitations through a Resend adapter, with local development returning a one-time preview URL when email is not configured. | B2B organizations control membership creation and production email delivery remains replaceable/configurable. | Accepted - confirmed 2026-07-29 |
| ADR-026 | Use Organization-scoped Membership records and derive Site authorization through the Organization -> Site relation. | The browser may request any slug, but every private query is re-authorized against the authenticated user's active membership. | Accepted - confirmed 2026-07-29 |
| ADR-027 | Dashboard roles are Viewer, Editor, Admin, and Owner: viewers read published dashboard content; editors can edit/preview drafts and publish/unpublish; admins/owners also manage membership and organization access. | Separates read-only client review from editorial mutation and management authority. | Accepted - confirmed 2026-07-29 |
| ADR-028 | Keep public delivery published-only and cached; render dashboard draft previews through private, no-store dashboard endpoints, and invalidate public tags through a signed host route after publish/unpublish. | Draft content stays outside the public cache while published pages retain static-like performance and targeted freshness. | Accepted - confirmed 2026-07-29 |
| ADR-029 | Keep draft preview entirely inside the authenticated dashboard canvas. The editor's external toolbar action opens the published site and is labeled `Open published`; no public Draft Mode cookie, preview redirect, or draft URL is exposed. | The existing dashboard session and Site-scoped draft endpoint already provide the required isolation with fewer public attack and cache-boundary concerns. | Accepted - confirmed 2026-08-03 |

## Current baseline constraints

| ID | Constraint | Impact |
| --- | --- | --- |
| ~~BASE-001~~ | ~~`host/` is still the default Next.js starter.~~ | ~~The first implementation slice must establish project conventions and integration boundaries.~~ Superseded by the CMS-driven tenant renderer and dashboard browse surface. |
| ~~BASE-002~~ | ~~No test runner is configured.~~ | ~~Test infrastructure is a first-class work item, not a final cleanup task.~~ Superseded by Vitest, Playwright, and CMS verification scripts. |
| BASE-003 | `Site.domain` is one unique string. | It can support a single early domain value but not verified aliases or multiple custom domains. |
| ~~BASE-004~~ | ~~There is no membership content model.~~ | Superseded by Membership, Invitation, and Audit Event content types plus the dashboard authorization service. |
| ~~BASE-005~~ | ~~Public CRUD find/findOne permissions are set by seed for several content types.~~ | ~~A delivery API and response-shape restriction are needed before broad public exposure is considered production-ready.~~ Superseded by the dedicated delivery boundary and restricted broad public CRUD permissions. |
| BASE-006 | Current page validation is application-level document-service validation. | Duplicate path and homepage rules need integration coverage; do not assume the database alone protects them. |

## Remaining questions requiring product confirmation

| ID | Question | Why it matters | Suggested default |
| --- | --- | --- | --- |
| OPEN-001 | What controlled root domain will be used for platform subdomains? | Determines host parsing, canonical URLs, wildcard DNS, and HTTPS setup. | Keep `ROOT_DOMAIN` environment-driven; choose a domain before real wildcard testing. |
| OPEN-002 | Where will Strapi and its media/database run? | Vercel is the proposed Next.js host, but the CMS needs persistent application and data hosting. | Evaluate Strapi Cloud or a persistent Node host with managed PostgreSQL/object storage. |
| OPEN-003 | When should editorial detail routes be added? | Determines whether Article/Event/Author/Category need dedicated frontend URLs. | Add them after the CMS-driven Page renderer unless a Page CTA requires one earlier. |
| OPEN-004 | Which email provider and consent workflow should replace the dummy Newsletter CTA? | Sending email creates provider, privacy, abuse, and data-retention requirements. | Keep the first release presentation-only; dashboard invitations use the separate Resend adapter. |
| OPEN-005 | Which production database and migration trigger will be used? | Determines backup, concurrency, durability, and scaling behavior. | Move from SQLite before production depends on durable multi-instance writes; PostgreSQL is the default candidate. |

## Change protocol

When a decision changes:

1. update this log;
2. update the system specification sections affected;
3. update task dependencies and acceptance criteria;
4. update or add tests that prove the new behavior;
5. record any migration or rollback requirement before implementing the change.
