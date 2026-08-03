# Frontend Implementation Work Breakdown

This plan turns the system specification into a sequence of reviewable work. Each task should be implemented in a small change with its tests, documentation updates, and evidence of acceptance. The task IDs are stable references for future discussion.

## 1. Delivery strategy

Build in vertical slices that produce a visible, testable result:

```text
Foundation
   -> published delivery contract
   -> local tenant routing
   -> first rendered homepage
   -> all current blocks and Site shell
   -> preview
   -> publish revalidation
   -> hardening and release
   -> dashboard, memberships, and custom domains
```

The first useful milestone is not “all components are coded.” It is:

```text
Two Sites + one host + published content + correct Site-scoped Page lookup
```

## 2. Milestones

| Milestone | Outcome | Exit gate |
| --- | --- | --- |
| M0 - Contract freeze | Agreed route, delivery, cache, and testing contracts | Open decisions that block M1 are answered |
| M1 - Published delivery slice | One host renders published CMS Pages for two Sites | Automated cross-tenant and published-only tests pass |
| M2 - Complete marketing renderer | All current Page blocks and Site shell render faithfully | Fixture-based visual, accessibility, and error tests pass |
| M3 - Preview | Editors can safely inspect draft Pages | Draft never leaks to public cache or anonymous traffic |
| M4 - Publish freshness | Publish events invalidate public results | End-to-end publish -> webhook -> fresh page test passes |
| M5 - Production hardening | Hosting, observability, SEO, performance, and release checks are ready | Release checklist is green |
| M6 - Customer platform | Dashboard, membership authorization, draft editing, preview, and mutations | Tenant authorization tests pass for every role |
| M7 - Custom domains | Verified domain aliases route to Sites | DNS/TLS/verification and takeover tests pass |

## 3. Dependency graph

```mermaid
flowchart LR
  M0[M0 Contract freeze] --> A[M1 Delivery slice]
  A --> B[M2 Renderer]
  B --> C[M3 Preview]
  B --> D[M4 Revalidation]
  C --> E[M5 Hardening]
  D --> E
  E --> F[M6 Dashboard and auth]
  E --> G[M7 Custom domains]
  F --> G
```

## 4. M0 - Contract freeze

### M0.1 Confirm product decisions

**Tasks:** `M0-01` to `M0-07`

- [ ] `M0-01` Confirm the platform root domain strategy and environment variable name.
- [x] `M0-02` Confirm that platform subdomains are the first tenant URL and custom domains are later.
- [x] `M0-03` Confirm that Strapi Admin is the first editing surface; defer the separate customer dashboard.
- [x] `M0-04` Confirm that the first release focuses on CMS-driven tenant Pages, existing blocks, themes, SEO, media, and CTAs; detail routes are later work.
- [x] `M0-05` Confirm that the Newsletter CTA is presentation-only/dummy in the first release.
- [ ] `M0-06` Confirm hosting provider requirements for wildcard DNS, TLS, and webhooks.
- [x] `M0-07` Confirm that SQLite remains the early CMS database, with a production migration gate before durable scaled operation.

**Acceptance:** The answers are recorded in `04-decision-log.md`, and no M1 task depends on an unresolved product choice.

### M0.2 Freeze the contracts

**Tasks:** `M0-08` to `M0-12`

- [x] `M0-08` Define the normalized hostname and Page path rules with examples, preferring `{siteSlug}.localhost` locally and `{siteSlug}.{ROOT_DOMAIN}` in production.
- [x] `M0-09` Define the published delivery response shape, error semantics, and complete Site/Page population allowlist.
- [x] ~~`M0-10` Define the preview entry inputs, authorization rule for the first release, and redirect policy.~~ Superseded by the authenticated dashboard canvas decision; the public renderer remains published-only.
- [ ] `M0-11` Define the publish event payload and tag invalidation mapping.
- [x] `M0-12` Choose Vitest for unit/integration/component tests and Playwright for browser E2E.

**Acceptance:** A developer can implement the host without inventing route, status, or cache semantics.

## 5. M1 - Published delivery slice

### M1.1 Host foundation

**Tasks:** `M1-01` to `M1-07`

- [x] `M1-01` Replace the default host page with the first application shell while preserving the existing Next.js 16 conventions.
- [x] `M1-02` Add environment validation for the CMS URL, root domain, and public delivery credential.
- [x] `M1-03` Add the application-level TypeScript types for Site, Page, render data, media, SEO, theme, and Page sections.
- [x] `M1-04` Add a server-only CMS client. Keep all Strapi credentials out of client modules.
- [x] `M1-05` Add request correlation and delivery error helpers.
- [x] `M1-06` Add the first test runner, test scripts, and CI-friendly commands.
- [x] `M1-07` Document local setup and fixture assumptions in the host README.

**Tests:** environment validation, server-only import boundary, CMS non-2xx handling, typed render-data fixture parsing.

### M1.2 CMS delivery boundary

**Tasks:** `M1-08` to `M1-15`

- [x] `M1-08` Add or define the published Page delivery route/service in the CMS.
- [x] `M1-09` Force published status inside the public delivery path; ignore caller-controlled draft status.
- [x] `M1-10` Resolve the Site by platform tenant key and scope the Page by Site plus normalized path.
- [x] `M1-11` Populate only the Site shell, Page SEO, Page sections, and required Site-scoped relations.
- [x] `M1-12` Return a stable render-data shape or add a host adapter that normalizes Strapi's response.
- [x] `M1-13` Return safe 404 for unknown Site/Page and stable 5xx behavior for CMS failure.
- [x] `M1-14` Add relation checks so cross-Site Article, Author, Category, and Event records are not delivered.
- [x] `M1-15` Restrict or retire broad public CRUD delivery permissions once the dedicated boundary is ready.

**Tests:** public cannot retrieve draft, same path resolves differently per Site, cross-Site relation is rejected, missing Page is 404, exact response shape is stable.

### M1.3 Local tenant routing

**Tasks:** `M1-16` to `M1-22`

- [x] `M1-16` Implement a pure hostname normalizer and parser.
- [x] `M1-17` Implement platform root, platform subdomain, unknown host, and local path-mode classification.
- [x] `M1-18` Implement the tenant route or Proxy rewrite without making Proxy the Site data authority.
- [x] `M1-19` Implement Page path normalization shared with the delivery lookup.
- [x] `M1-20` Reserve platform/API/Next internal paths.
- [x] `M1-21` Render `/` as the Site homepage and support one nested Page path.
- [x] `M1-22` Add safe 404 and canonical redirect behavior.

**Tests:** host parsing table tests, local path routing, subdomain routing, unknown host, nested path, trailing slash, traversal and reserved-path rejection.

### M1.4 First rendered homepage

**Tasks:** `M1-23` to `M1-26`

- [x] `M1-23` Build the Site shell with a temporary but structured header/footer.
- [x] `M1-24` Build the first Hero block from the seeded fixture.
- [x] `M1-25` Apply the first theme tokens and site metadata.
- [x] `M1-26` Add an end-to-end smoke test for two seeded Sites.

**Implementation note:** The first slice now renders every currently seeded homepage block. Environment validation, request correlation/error mapping, CRUD permission tightening, and the CMS-backed published/draft/Site-scope integration check are now implemented; hostile cross-Site fixture coverage remains a broader security follow-up.

**Milestone M1 exit criteria:**

- [x] Two Sites render from one Next.js process.
- [x] `/` is scoped correctly per Site.
- [x] Public mode receives published data only.
- [x] A missing Page is a safe 404.
- [x] Unit and integration tests pass.

## 6. M2 - Complete marketing renderer

### M2.1 Site shell and theme

**Tasks:** `M2-01` to `M2-08`

- [x] ~~`M2-01` Implement the approved theme preset mapping: Atelier, Meridian, and Signal.~~
- [x] ~~`M2-02` Map all CMS colors, font enums, and radius styles to safe host tokens.~~
- [x] ~~`M2-03` Implement Header links, primary action, secondary action, and variants.~~
- [x] ~~`M2-04` Implement Footer columns, legal links, copyright, note, and description.~~
- [x] ~~`M2-05` Implement logo, favicon, responsive image handling, and missing-media fallback.~~
- [x] ~~`M2-06` Implement metadata fallback from Page SEO to Site default SEO to title/name.~~
- [x] ~~`M2-07` Add canonical URL and robots handling.~~
- [ ] `M2-08` Add theme contrast and keyboard navigation checks.

### M2.2 Page block renderers

**Tasks:** `M2-09` to `M2-20`

- [x] ~~`M2-09` Implement the Page renderer registry keyed by `__component`.~~
- [x] ~~`M2-10` Implement Hero variants, slides, CTAs, metrics, and article links.~~
- [x] ~~`M2-11` Implement Article Feed manual/latest/category sources and layouts.~~
- [x] ~~`M2-12` Implement Event Feed list/tiles layouts and registration states.~~
- [x] ~~`M2-13` Implement People Feed layouts, avatars, coverage, and limits.~~
- [x] ~~`M2-14` Implement Image Banner variants, overlays, media, and links.~~
- [x] ~~`M2-15` Implement FAQ disclosure behavior.~~
- [x] ~~`M2-16` Implement Newsletter CTA presentation and explicit submission boundary.~~
- [ ] `M2-17` Add empty, loading, and unavailable-related-content states for each site.
- [x] ~~`M2-18` Add unsupported block behavior and diagnostics.~~
- [ ] `M2-19` Add safe link and rich text handling.
- [x] ~~`M2-20` Add responsive behavior for mobile, tablet, and desktop layouts.~~

**Tests:** each block has fixture coverage, renderer mapping coverage, missing/empty data tests, keyboard/accessibility tests, and visual regression or screenshot evidence where appropriate.

### M2.3 Content fixtures and visual verification

**Tasks:** `M2-21` to `M2-25`

- [x] ~~`M2-21` Create a deterministic host fixture using the existing Atelier, Meridian, and Signal data.~~
- [x] ~~`M2-22` Verify each seeded Page block appears at least once in a test Page.~~
- [x] ~~`M2-23` Add a fixture with the same Page path in two Sites.~~
- [x] ~~`M2-24` Add visual snapshots for the three theme presets at defined viewport sizes.~~
- [ ] `M2-25` Record known fixture limitations, including external media and newsletter behavior.

**Milestone M2 exit criteria:**

- [x] ~~All current Page dynamic-zone blocks render.~~
- [x] ~~All three seeded themes render with their intended visual identity.~~
- [x] ~~Site shell and metadata are complete.~~
- [x] ~~No supported block silently disappears because of a missing mapping.~~
- [ ] Accessibility and visual checks pass at agreed viewports.

**M2 implementation status (2026-07-27):** The renderer and fixture implementation is complete. The temporary Atelier hero mismatch was corrected as local CMS database drift; it is not a repository contract change. Remaining M2 work is acceptance hardening: broader accessibility/security coverage, explicit empty/loading/unavailable behavior, rich-text coverage if introduced, and fixture limitation notes.

## 7. M3 - Preview

### M3.1 Draft delivery

**Tasks:** `M3-01` to `M3-06`

- [x] `M3-01` Add a private draft render contract that forces `status=draft` internally.
- [x] `M3-02` Keep preview credentials server-side.
- [x] `M3-03` Ensure draft delivery is Site-scoped and cannot query another Site by changing the URL.
- [x] `M3-04` Add `no-store` or equivalent private-cache behavior.
- [x] `M3-05` Add preview response metadata that prevents indexing.
- [x] `M3-06` Add a deterministic dashboard fixture whose draft homepage title differs from its published title.

### M3.2 Public preview flow decision

**Tasks:** `M3-07` to `M3-13`

- [x] ~~`M3-07` Implement preview entry route with secret/session validation.~~ Superseded by the authenticated dashboard canvas decision; no public preview entry route is exposed.
- [x] ~~`M3-08` Validate Site and Page before enabling preview.~~ Superseded; dashboard render requests already authorize the Organization/Site/Page boundary.
- [x] ~~`M3-09` Derive the redirect destination from trusted Site/Page records.~~ Superseded; the editor stays on the dashboard route and the published link is explicitly labeled `Open published`.
- [x] ~~`M3-10` Enable the preview/Draft Mode cookie.~~ Superseded; draft state is carried by the private dashboard render request, not a public cookie.
- [x] ~~`M3-11` Implement preview disable/exit route.~~ Superseded; leaving the editor ends draft access and public delivery is always published-only.
- [x] ~~`M3-12` Decide how preview URLs behave for platform subdomains and future custom domains.~~ Superseded; there are no public draft preview URLs.
- [x] ~~`M3-13` Add rate limiting and structured denial diagnostics.~~ Superseded for preview; retain abuse controls for authentication, webhooks, and future public preview contracts.

**Tests:** draft-only difference, private dashboard cache/noindex headers, editor/viewer role isolation, cross-Organization denial, public published-only delivery, populated relation save round-trip.

**Milestone M3 exit criteria:** An authorized dashboard editor sees draft data in the Live draft preview canvas, viewers and other Organizations are denied, anonymous delivery continues to return published data, and dashboard responses cannot be publicly cached or indexed.

## 8. M4 - Publish revalidation

### M4.1 CMS publish event

**Tasks:** `M4-01` to `M4-06`

- [ ] `M4-01` Identify the Strapi events emitted for Page, Site, Article, Author, Category, Event, and media changes.
- [ ] `M4-02` Define the normalized webhook payload with event ID, event type, content type, document ID, Site identity, and path where available.
- [ ] `M4-03` Configure the CMS webhook target per environment.
- [ ] `M4-04` Protect the webhook with a dedicated secret/signature.
- [ ] `M4-05` Make duplicate events safe.
- [ ] `M4-06` Document retry and failure handling.

### M4.2 Next.js invalidation

**Tasks:** `M4-07` to `M4-13`

- [x] `M4-07` Implement the revalidation Route Handler.
- [x] `M4-08` Validate and map event data to server-known cache tags.
- [x] `M4-09` Invalidate Page tags for Page changes.
- [ ] `M4-10` Invalidate Site shell/site-wide tags for Site changes.
- [ ] `M4-11` Invalidate the owning Site for related content changes in the first safe version.
- [ ] `M4-12` Emit metrics/logs for accepted, rejected, duplicate, and failed events.
- [ ] `M4-13` Add a revalidation health check or operational replay procedure.

**Tests:** signature/secret validation, forged event rejection, page invalidation, site invalidation, related-content invalidation, duplicate event idempotency, webhook retry behavior.

**Milestone M4 exit criteria:** A publish event changes the next anonymous response without a full deployment, and the invalidation scope is correct and observable.

## 9. M5 - Production hardening

### M5.1 Quality gates

**Tasks:** `M5-01` to `M5-09`

- [ ] `M5-01` Add lint, typecheck, unit, integration, E2E, and build commands to the root orchestration layer where appropriate.
- [ ] `M5-02` Add CI configuration or a documented CI command sequence.
- [ ] `M5-03` Add accessibility checks for all block variants and themes.
- [ ] `M5-04` Add metadata, canonical, robots, and 404 verification.
- [ ] `M5-05` Add responsive visual verification at agreed viewports.
- [ ] `M5-06` Measure warm-cache and cold-cache performance.
- [ ] `M5-07` Check image loading, font loading, and client bundle behavior.
- [ ] `M5-08` Add error boundaries and safe CMS failure behavior.
- [ ] `M5-09` Run a security review against the checklist in `03-test-and-acceptance-checklist.md`.

### M5.2 Operations and deployment

**Tasks:** `M5-10` to `M5-18`

- [ ] `M5-10` Provision wildcard platform subdomain routing.
- [ ] `M5-11` Configure environment-specific CMS URL and credentials.
- [ ] `M5-12` Configure media URL/image domain behavior.
- [ ] `M5-13` Configure webhook connectivity and secret rotation procedure.
- [ ] `M5-14` Add structured logs and request correlation.
- [ ] `M5-15` Add health checks and alerts for CMS, host, and webhook failures.
- [ ] `M5-16` Confirm production database, backup, restore, and migration procedure.
- [ ] `M5-17` Document rollback for host deployment, CMS schema, and content publish errors.
- [ ] `M5-18` Prepare a seeded staging environment with two or more Sites.

**Milestone M5 exit criteria:** The release checklist is green in staging, the public route works through the real hosting shape, and rollback is documented and rehearsed.

## 10. M6 - Customer dashboard and authorization

The first customer-platform slice is now in progress by explicit product decision. Production hardening, automated security coverage, and richer editing controls remain release gates.

### M6.1 Membership model

**Tasks:** `M6-01` to `M6-09`

- [x] `M6-01` Define User, Membership, Organization, and role ownership.
- [x] `M6-02` Define owner/admin/editor/viewer permissions.
- [x] `M6-03` Define invitation, acceptance, revocation, and offboarding behavior.
- [x] `M6-04` Add membership storage and migration.
- [x] `M6-05` Add authenticated session strategy.
- [x] `M6-06` Add service/policy checks at the organization and Site boundaries.
- [x] `M6-07` Ensure browser-provided Organization/Site IDs are always re-authorized.
- [x] `M6-08` Add audit events for sensitive mutations and publishes.
- [ ] `M6-09` Add role matrix tests for every private action.

### M6.2 Dashboard workflows

**Tasks:** `M6-10` to `M6-19`

- [x] `M6-10` Build organization and Site selection.
- [x] `M6-11` Build Page list with status and path.
- [x] `M6-12` Build Page edit workflow or integrate an approved editor.
- [x] `M6-13` Build the authenticated draft canvas entry from the dashboard.
- [x] `M6-14` Build publish/unpublish controls with permission checks.
- [x] `M6-15` Build media selection and upload behavior.
- [ ] `M6-16` Complete Site theme/navigation/footer management; the current slice covers header presentation/logo/favicon and footer presentation fields, while full links/copy management remains.
- [ ] `M6-17` Add optimistic UI only where mutation rollback is safe.
- [x] `M6-18` Add mutation error and stale-data handling.
- [ ] `M6-19` Add dashboard audit and accessibility checks.

**M6 implementation status (2026-08-03):** The first vertical slice is implemented with Strapi Users & Permissions, invite acceptance, encrypted host sessions, Organization/Membership authorization, role-aware dashboard pages, private public/draft views, structured block fields, media selection/upload, partial Site-shell controls, publish/unpublish, audit events, and signed public-cache revalidation. The editor normalizes populated content relations on save, but relation selectors for new Article/Event/People feeds and complete navigation/footer management remain follow-up work, along with automated role-matrix and dashboard accessibility coverage.

**Scope note (2026-08-03):** Responsive canvas sizing, visual presentation polish, shader/motion treatment, media controls, and partial Site-shell controls are ahead of the core M3 contract. They remain parallel work and are not expanded or refactored here; the remaining product gaps are tracked as relation-selector, full-shell, revalidation, and release-hardening tasks.

## 11. M7 - Custom domains

### M7.1 Domain model and verification

**Tasks:** `M7-01` to `M7-10`

- [ ] `M7-01` Replace the single-domain assumption with normalized SiteDomain records.
- [ ] `M7-02` Define platform and custom domain ownership rules.
- [ ] `M7-03` Implement verification token/challenge generation.
- [ ] `M7-04` Implement verification status and re-check behavior.
- [ ] `M7-05` Prevent domain assignment to more than one Site.
- [ ] `M7-06` Prevent takeover through stale or deleted mappings.
- [ ] `M7-07` Add primary/canonical domain selection.
- [ ] `M7-08` Add domain disconnect and fallback behavior.
- [ ] `M7-09` Add domain mapping cache invalidation.
- [ ] `M7-10` Add audit logging for domain changes.

### M7.2 Hosting and routing

**Tasks:** `M7-11` to `M7-17`

- [ ] `M7-11` Configure provider custom-domain/TLS integration.
- [ ] `M7-12` Route verified domains to the host.
- [ ] `M7-13` Resolve verified hostname to the correct Site.
- [ ] `M7-14` Redirect non-primary aliases to the canonical host where required.
- [ ] `M7-15` Test domain removal and reassignment.
- [ ] `M7-16` Test preview and cookie behavior on custom domains.
- [ ] `M7-17` Test DNS/TLS failure states and user-facing guidance.

## 12. Future optimization tasks

These are intentionally not prerequisites for the first public renderer:

- reverse dependency graph for precise related-content revalidation;
- edge caching and regional delivery tuning;
- route prefetching and block-level code splitting;
- content version history and scheduled publishing;
- localization;
- template cloning and reusable sections;
- tenant usage limits and billing;
- dedicated enterprise isolation options;
- analytics and conversion integrations.

## 13. Recommended implementation order for our pair sessions

When working together, use this order unless an agreed product decision changes it:

1. `M0-08` to `M0-12`: freeze contracts and test approach.
2. `M1-01` to `M1-07`: establish host foundation.
3. `M1-08` to `M1-15`: establish a safe published delivery boundary.
4. `M1-16` to `M1-22`: implement host/path resolution.
5. `M1-23` to `M1-26`: render the first real homepage.
6. `M2-01` to `M2-20`: complete shell and blocks one vertical slice at a time.
7. `M2-21` to `M2-25`: fixture and visual verification.
8. `M3-01` to `M3-13`: preview.
9. `M4-01` to `M4-13`: publish revalidation.
10. `M5-01` to `M5-18`: production hardening.
11. Revisit `M6` and `M7` after the first public milestone decisions are confirmed.

## 14. Per-task completion rule

No task is complete until:

- the implementation is documented at the interface boundary;
- its focused tests pass;
- the relevant acceptance checklist is checked;
- error and unauthorized cases are covered where applicable;
- no secret or cross-tenant path is introduced;
- lint/typecheck/build remain green when relevant;
- the decision log is updated if behavior changed from the specification.
