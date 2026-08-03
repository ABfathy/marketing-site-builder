# Test and Acceptance Checklist

This document defines how the system will be proven as it is built. It is a release gate, not a list to complete only at the end.

## 1. Test strategy

Use the smallest test layer that proves the behavior, then add an end-to-end test for critical cross-boundary flows.

| Layer | Purpose | Recommended tool |
| --- | --- | --- |
| Static | Type safety and lint rules | TypeScript, ESLint |
| Pure unit | Host/path normalization, tag mapping, theme mapping, safe-link rules | Vitest |
| CMS integration | Strapi document validation, delivery scope, draft/public behavior | Vitest or a Strapi-backed test harness |
| Host integration | Server delivery functions, response normalization, error mapping | Vitest with mocked CMS responses |
| Component | Block states, accessibility, metadata inputs | React Testing Library + Vitest |
| Browser E2E | Real hostname/path, preview, publish/revalidation, 404 | Playwright |
| Visual | Theme and responsive regression | Playwright screenshots or an agreed visual tool |
| Performance | Cold/warm cache and page weight | Lighthouse/Pagespeed equivalent plus request timing |
| Security | Secrets, host allowlist, tenant boundary, redirect and webhook abuse | Automated tests plus manual review |

The exact libraries can be finalized in `M0-12`. The behavior and acceptance criteria below are tool-independent.

### Current verification status

The first host slice now has executable Vitest and Playwright coverage:

- Vitest: tenant subdomain/path classification, reserved local paths, delivery URL construction, cache tags, and server-side token forwarding.
- Playwright: Atelier subdomain delivery, Atelier localhost path fallback, and Meridian subdomain delivery.
- CMS-backed M1 verification now covers published-only behavior, draft-query ignoring, Site-scoped same-path delivery, safe 404s, response correlation, and broad public CRUD restriction through `cms/scripts/verify-m1-delivery.js`.
- CMS-backed M2 verification covers the three registered presets, authoritative section order, all current blocks, section treatments, banner widths, and newsletter layouts through `cms/scripts/verify-m2-renderer.js`. A temporary Atelier hero mismatch was corrected as local CMS database drift; it did not require a repository or contract change.
- CMS-backed M3 verification covers the deterministic draft marker, editor/viewer and cross-Organization denial, private draft cache behavior, populated relation round-trips, cross-Site relation rejection, and published-only delivery through `cms/scripts/verify-m3-dashboard.js`.
- M3 verification now includes a hostile cross-Site relation payload that asserts rejection; broader fixture expansion remains a security follow-up.
- The Atelier visual pass now follows the root `design/figma-design` reference for header translucency, content width, full-bleed banner, hero controls, section composition, newsletter CTA, and footer. Committed screenshot baselines exist for all three seeded themes at desktop, tablet, and mobile viewports.

## 2. Required test fixtures

Create deterministic test data with at least:

```text
Organization Alpha
  Site atelier
    Page /
    Page /about
    Page /stories/first-story
    published and draft versions that differ

Organization Beta
  Site meridian
    Page /
    Page /about

Site signal
  Page / with every current Page block represented across fixtures
```

The fixture set must also include:

- two Sites that both have `/about`;
- one draft Page with an unchanged published version;
- one seeded homepage whose draft title contains `[DRAFT FIXTURE]` while the published title does not;
- one Page with missing optional SEO fields where fallback applies;
- one Site with a missing logo or favicon;
- empty Article, Event, People, FAQ, and Newsletter data states;
- a cross-Site relation attempt;
- an unknown Site key;
- an unknown host;
- a reserved path;
- a nested Page path;
- a malformed and trailing-slash path;
- a forged webhook event;
- a duplicate webhook event;
- an unsupported component discriminator for renderer fallback tests.

## 3. Static and build checklist

- [x] `host` TypeScript passes with strict settings.
- [x] `host` ESLint passes.
- [x] `host` production build passes.
- [x] `cms` production build passes after the CMS boundary change.
- [ ] Root setup/build/lint commands remain usable.
- [ ] No test or build output includes tokens, cookies, or draft payloads.
- [x] No client module imports a server-only delivery credential.
- [x] Every supported CMS block has a corresponding host mapping or an explicit tracked exception.
- [x] Environment validation fails early and names the invalid/missing variable without printing its value.

## 4. Hostname and path unit tests

| ID | Scenario | Expected result |
| --- | --- | --- |
| ROUTE-01 | Lowercase platform subdomain | Resolves to the expected tenant key. |
| ROUTE-02 | Platform host with port in local development | Port is removed for comparison. |
| ROUTE-03 | Trailing-dot hostname | Normalizes safely before lookup. |
| ROUTE-04 | Root platform domain | Classified as platform route, not a tenant. |
| ROUTE-05 | `www` platform domain | Classified according to the configured root-domain policy. |
| ROUTE-06 | Unknown subdomain | Safe unknown-host result; no arbitrary CMS lookup. |
| ROUTE-07 | Local path mode `/atelier/about` | Extracts tenant key `atelier` and Page path `/about`. |
| ROUTE-08 | Local homepage `/atelier` | Resolves Page path `/`. |
| ROUTE-09 | Root Page `/` | Preserved exactly. |
| ROUTE-10 | `/about/` | Normalizes to `/about` or redirects according to the chosen policy. |
| ROUTE-11 | Missing leading slash in internal input | Normalizes to a leading slash. |
| ROUTE-12 | Repeated slashes | Follows the documented redirect/rejection policy. |
| ROUTE-13 | `..` path traversal | Rejected and never sent to CMS. |
| ROUTE-14 | `/api`, `/_next`, `/dashboard` | Reserved from Site Page routing. |
| ROUTE-15 | Query and fragment | Not included in Page identity. |
| ROUTE-16 | Malformed hostname | Safe rejection without throwing a public stack trace. |

## 5. CMS content-model and delivery tests

| ID | Scenario | Expected result |
| --- | --- | --- |
| CMS-01 | Create Page without Site | Rejected. |
| CMS-02 | Create home Page at `/` | Accepted. |
| CMS-03 | Create home Page at `/home` | Rejected. |
| CMS-04 | Create non-home Page at `/` | Rejected. |
| CMS-05 | Create duplicate normalized path in one Site | Rejected. |
| CMS-06 | Create same path in another Site | Accepted. |
| CMS-07 | Save trailing-slash path | Stored in normalized form. |
| CMS-08 | Publish Page without a valid draft | Rejected according to current validation contract. |
| CMS-09 | Public delivery with no status parameter | Returns published content only. |
| CMS-10 | Public delivery with `status=draft` | Draft is not returned; request is rejected or ignored by the public boundary. |
| CMS-11 | Dashboard draft delivery | Returns draft content only with private authorization. |
| CMS-12 | Page path lookup without Site scope | No delivery route permits this query. |
| CMS-13 | Site A Page references Site B Article | Rejected or omitted safely; never delivered as valid Site A content. |
| CMS-14 | Unknown Page | Stable 404 contract. |
| CMS-15 | Strapi unavailable | Stable error mapping and diagnostic event. |
| CMS-16 | Unsupported block in CMS payload | Host fallback/diagnostic behavior is stable. |
| CMS-17 | Missing optional media | Renderer receives a safe absent value and does not crash. |
| CMS-18 | Seed re-run | Existing fixture behavior remains deterministic and does not create duplicate Site-scoped Pages. |
| CMS-19 | Update an existing Page draft without changing its Site | Draft update succeeds and retains the existing draft Site relation. |
| CMS-20 | Publish an existing valid Page | Publish succeeds and public delivery remains published-only. |
| CMS-21 | Submit invalid Page ownership/path data | Strapi returns a validation response with the actionable rule message rather than HTTP 500. |

## 6. Delivery and cache tests

| ID | Scenario | Expected result |
| --- | --- | --- |
| CACHE-01 | First public request | Fetches published render data and establishes documented tags. |
| CACHE-02 | Repeated public request | Uses cached data/result according to configured policy. |
| CACHE-03 | Dashboard draft request | Returns `Cache-Control: private, no-store` and bypasses shared public cache. |
| CACHE-04 | Dashboard draft response then public request | Public request still returns published content. |
| CACHE-05 | Page publish event | Invalidates the affected Page tag. |
| CACHE-06 | Site publish/update event | Invalidates Site shell and affected Page results. |
| CACHE-07 | Article/Event/Author/Category change | Invalidates owning Site or documented reverse dependencies. |
| CACHE-08 | Forged webhook secret | Rejected without invalidation. |
| CACHE-09 | Unknown document ID in webhook | Rejected or safely ignored; no arbitrary tag invalidation. |
| CACHE-10 | Duplicate webhook event | Safe and idempotent. |
| CACHE-11 | Webhook retry | Does not produce incorrect content or an error storm. |
| CACHE-12 | Domain mapping change | Invalidates domain resolution cache once domain support exists. |

## 7. Renderer and component tests

### 7.0 Atelier reference fidelity

- [ ] Compare the rendered Atelier against `design/figma-design/src/App.tsx` at desktop and mobile reference viewports.
- [x] Fixed translucent header and 73px page offset match the reference structure.
- [x] Hero overlay, CTA shape, and navigation controls match the reference structure.
- [x] Content width, full-bleed image banner, featured story, contributors, FAQ, newsletter, and footer match the reference structure.
- [x] ~~Add committed screenshot baselines once the reference viewport dimensions are frozen.~~

For every block, test the happy path, missing optional fields, empty relation, invalid relation, responsive behavior, keyboard behavior where interactive, and unsupported enum fallback.

### Site shell

- [ ] Header renders links in CMS order.
- [ ] Header primary and secondary actions render their configured variants.
- [ ] Footer renders columns, legal links, copyright, note, and description.
- [ ] Missing Header/Footer data uses the documented minimal fallback.
- [ ] Logo and favicon media URLs are safe and correctly used.
- [ ] Theme preset values apply to CSS variables.
- [ ] Arbitrary invalid color/font/radius values do not create unsafe CSS.
- [ ] Theme colors pass contrast checks for text and controls.

### Hero

- [ ] Full-bleed, split, and orbit variants render.
- [ ] One and multiple slides render.
- [ ] Slide controls have accessible names and state.
- [ ] Missing image and missing optional CTA do not crash.
- [ ] Article relation links remain within the owning Site.

### Article feed

- [ ] Manual, latest, and category source behaviors are correct.
- [ ] Grid, list, carousel, and featured-stack layouts render.
- [ ] Limit is enforced.
- [ ] Author/category/read-time/score/cover toggles work.
- [ ] Empty feed has an intentional state.
- [ ] Featured article has the correct metadata toggles.

### Event feed

- [ ] List and tiles layouts render.
- [ ] Event date/time/location displays correctly.
- [ ] Open, sold-out, closed, and cancelled states render correctly.
- [ ] Missing registration URL does not create a broken link.
- [ ] Empty feed has an intentional state.

### People feed

- [ ] Circles, cards, list, and meter layouts render.
- [ ] Avatar fallback is accessible.
- [ ] Coverage display is hidden/shown correctly.
- [ ] Empty feed has an intentional state.

### Image banner

- [ ] Editorial, report, and field-guide variants render.
- [ ] Dark and light overlays preserve text contrast.
- [ ] Missing link does not produce a dead interactive wrapper.

### FAQ

- [ ] Question/answer items preserve CMS order.
- [ ] Disclosure controls are keyboard accessible.
- [ ] Screen readers can determine expanded/collapsed state.
- [ ] Empty items are handled safely.

### Newsletter CTA

- [ ] Split, centered, and full-width layouts render.
- [ ] Labels, placeholder, privacy text, and success copy render.
- [ ] The submission behavior is either implemented and tested or explicitly marked presentation-only.
- [ ] No email is sent to an undefined provider.

## 8. SEO and metadata tests

- [ ] Page SEO title wins over Site default SEO.
- [ ] Site default SEO is used when Page SEO is absent.
- [ ] Page title/Site name fallback is used when both are absent.
- [ ] Meta description follows the same documented fallback.
- [ ] Open Graph image is present when configured.
- [ ] Missing Open Graph image does not produce an invalid URL.
- [ ] Canonical URL uses the normalized canonical host and path.
- [ ] Trailing slash policy is consistent in canonical URLs.
- [ ] Dashboard draft responses and dashboard HTML have `noindex` behavior; published tenant pages remain indexable.
- [ ] Public 404 responses return the correct status and do not publish Page metadata.
- [ ] Favicon uses the configured Site media.

## 9. Dashboard draft-isolation tests

| ID | Scenario | Expected result |
| --- | --- | --- |
| DRAFT-01 | Authorized editor dashboard render | Draft fixture marker is returned. |
| DRAFT-02 | Viewer dashboard draft render | Request is denied with a stable forbidden response. |
| DRAFT-03 | Cross-Organization identifier change | Request is denied and does not reveal another Organization. |
| DRAFT-04 | Dashboard draft response headers | `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow` are present. |
| DRAFT-05 | Dashboard HTML metadata | Dashboard route emits `robots: noindex, nofollow`. |
| DRAFT-06 | Draft render followed by anonymous delivery | Anonymous delivery returns the published fixture marker, never the draft marker. |
| DRAFT-07 | Populated relation save round-trip | Article/Event/People relations remain present and Site-scoped after save. |
| DRAFT-08 | Editor toolbar | Published external link is labeled `Open published`; draft preview remains in-canvas. |
| DRAFT-09 | Cross-Site relation in a draft payload | Save is rejected with an actionable Site-scope error and the existing draft remains unchanged. |

## 10. Tenant isolation tests

- [ ] Site A cannot render Site B's Page by changing only the path.
- [ ] Site A cannot render Site B's Page by changing only the tenant key.
- [ ] Same Page path on two Sites resolves to two distinct records.
- [ ] A Site A Page cannot include Site B Article, Author, Category, or Event data.
- [ ] Unknown Site lookup does not reveal another Site's existence.
- [ ] Dashboard users cannot read or mutate an Organization they do not belong to.
- [ ] A browser-provided Organization/Site ID is always re-authorized.
- [ ] Viewer cannot mutate or publish.
- [ ] Editor can edit only allowed content and cannot administer membership.
- [ ] Admin/Owner behavior is explicit and tested.

## 11. Browser E2E scenarios

### Public visitor

- [ ] Open platform subdomain homepage and verify Site-specific branding.
- [ ] Open nested Page and verify Page-specific sections.
- [ ] Open the same path on another Site and verify content differs correctly.
- [ ] Open missing Page and verify 404.
- [ ] Open unknown host and verify safe response.
- [ ] Reload after cache warm-up and verify public content remains stable.

### Dashboard draft editor

- [ ] Seed a draft difference in the CMS fixture.
- [ ] Open the authenticated editor and verify the draft difference is visible in the Live draft preview canvas.
- [ ] Verify the dashboard draft response is private and non-indexable.
- [ ] Open the same public URL in a clean browser context.
- [ ] Verify anonymous visitor sees published content.
- [ ] Verify the toolbar action is labeled Open published.

### Publish freshness

- [ ] Change and publish a Page.
- [ ] Deliver the webhook.
- [ ] Verify the next public request reflects the published change.
- [ ] Change a related Article/Event/Author and verify documented invalidation scope.
- [ ] Replay the same webhook and verify no regression.

## 12. Accessibility checklist

- [ ] Keyboard-only traversal works for navigation, CTAs, disclosures, carousels, and forms.
- [ ] Focus is visible and not trapped incorrectly.
- [ ] Heading levels are logical for every Page.
- [ ] Images have meaningful alt text or intentional decorative treatment.
- [ ] Links have meaningful names.
- [ ] Buttons are buttons; links are links.
- [ ] Forms have labels, error states, and success states.
- [ ] Color contrast passes for all three seeded themes.
- [ ] Reduced motion is respected.
- [ ] Layout remains usable at mobile, tablet, desktop, and zoomed text sizes.

## 13. Performance checklist

- [ ] Warm public Page requests do not make unnecessary CMS round trips.
- [ ] Cold and warm latency are recorded.
- [ ] Largest/primary image is optimized and prioritized intentionally.
- [ ] Below-the-fold images are lazy loaded.
- [ ] Fonts are limited to approved mappings and do not block rendering unexpectedly.
- [ ] Client JavaScript remains proportional to the Page blocks present.
- [ ] Dashboard draft delivery bypasses public cache without affecting public cache warm-up.
- [ ] Related content invalidation is correct before it is optimized.

## 14. Security release checklist

- [ ] Public routes cannot request draft state.
- [ ] Dashboard draft delivery requires the encrypted dashboard session and never accepts a public draft query.
- [ ] Webhook secret/signature is validated.
- [ ] Host allowlist is enforced.
- [ ] Custom domains, once enabled, require verification.
- [ ] Canonical redirects cannot be controlled by arbitrary query parameters.
- [ ] Cross-Site relations are rejected or omitted.
- [ ] CMS failure does not leak stack traces or secrets.
- [ ] Rich text and links are sanitized/validated.
- [ ] CMS-provided CSS values are constrained.
- [ ] Logs exclude secrets, cookies, and raw draft content.
- [ ] Rate limits or abuse controls exist for authentication and webhook routes; future public preview contracts inherit the same requirement.

## 15. Release gates

### M1 published delivery gate

- [x] Two Sites render from one host.
- [x] Same path works independently per Site.
- [x] Published-only behavior is proven.
- [x] 404, CMS error, and invalid payload behavior is proven.
- [x] Host/path unit tests pass.
- [x] CMS delivery integration tests pass.
- [x] Browser smoke test passes.

### M2 renderer gate

- [ ] All current blocks render.
- [ ] All seeded themes render.
- [ ] Responsive and accessibility checks pass.
- [ ] Metadata and canonical checks pass.
- [ ] Visual snapshots are reviewed.

### M3 dashboard draft gate

- [ ] Draft is visible only through an authorized dashboard render and the Live draft preview canvas.
- [ ] Dashboard responses cannot poison the public cache and are marked noindex.
- [ ] Viewer and cross-Organization denial tests pass.
- [ ] Anonymous delivery remains published-only.

### M4 revalidation gate

- [ ] Valid publish event invalidates correct tags.
- [ ] Forged and malformed events are rejected.
- [ ] Duplicate event is idempotent.
- [ ] A browser E2E test proves publish -> fresh public response.

### M5 production gate

- [ ] Clean checkout setup works.
- [ ] Lint, typecheck, tests, and build pass.
- [ ] Staging uses the real hosting shape.
- [ ] Observability is available.
- [ ] Backup and rollback procedures are documented.
- [ ] Security checklist is reviewed.

## 16. Definition of done for every task

- [ ] Behavior is described in the system specification or a linked decision.
- [ ] Focused automated tests are added or the reason for a manual-only test is recorded.
- [ ] Error, empty, and unauthorized cases are considered.
- [ ] Tenant scope is explicit.
- [ ] No secrets are exposed.
- [ ] Relevant lint/typecheck/build commands pass.
- [ ] Acceptance criteria are checked.
- [ ] Follow-up work is recorded as a task rather than left implicit.
