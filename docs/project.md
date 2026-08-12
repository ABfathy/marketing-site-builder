# Project

## What this is

Marketing Site Builder is a multi-tenant marketing site platform. One Next.js app renders many sites. Strapi stores organizations, sites, pages, marketing content, media, and dashboard data.

The ownership model is:

```text
Organization -> Site -> Page
```

## Main flows

Public visitors open a site by its tenant hostname. Locally this is `{siteSlug}.localhost:3000`; deployed environments use `{siteSlug}.{ROOT_DOMAIN}`. The host resolves the Site and Page, fetches published render data from the CMS, and renders the page.

Editors sign in, choose an Organization and Site, edit a draft, preview it inside the dashboard, and publish it. A publish change revalidates the affected public content.

Inside the Page editor, Miko can answer questions, run bounded Page audits and
Site-media searches, or turn an explicit editing request into a proposal. The
editor reviews every proposed field change before it enters the existing lock,
reducer, and draft-save path.

## Current scope

- Published tenant pages with a shared Site shell at `{siteSlug}.{ROOT_DOMAIN}/{pagePath}`.
- Site themes, navigation, footer, SEO, media, and current Page blocks.
- Invite-only dashboard access with Viewer, Editor, Admin, and Owner roles.
- Private draft rendering, page editing, media controls, publish/unpublish, and audit events.
- Scheduled page publication and cancellation with immutable snapshots.
- English and Arabic localized drafts and public delivery.
- Server-side CMS delivery and signed public-cache revalidation.
- Feature-flagged Dashboard AI chat, read-only Page tools, and reviewed
  editor-only proposals.

The Newsletter CTA is presentation-only. It does not send email.

## Not in scope yet

- Customer-owned custom domains.
- Article, Event, Author, or Category detail routes.
- Billing and a real newsletter workflow.
- Full Site-shell editing and new relation selectors where the dashboard does not support them yet.

## Success checks

Use these checks for a release or a change that crosses the CMS and host:

- The seeded `atelier`, `meridian`, and `signal` Sites render from one host.
- The same Page path can exist on two Sites without mixing their content.
- Anonymous requests return published content only.
- Dashboard permissions and cross-Site checks reject unauthorized access.
- A publish can be followed through to a fresh public response.
- Dashboard AI cannot write without approval, and an approved proposal still
  passes revision, scope, lock, and save checks.
- `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` pass.

Keep goals tied to a user-visible behavior or a check. Do not add targets that the project cannot measure.
