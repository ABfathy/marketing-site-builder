# Decisions

Use this file for choices that affect code, data, or deployment. If a choice changes, update the row and add a short note.

| Area | Current decision |
| --- | --- |
| Frontend | One Next.js app renders all tenant sites. |
| CMS | One Strapi app owns the `Organization -> Site -> Page` model and related content. |
| Page identity | `Page.path` is normalized and unique within a Site; `/` is the homepage. |
| Public delivery | The host fetches published render data server-side through a Site-scoped delivery boundary. |
| Drafts | Strapi owns draft/published state; dashboard drafts render through private, no-store requests. |
| Authentication | Strapi Users & Permissions backs invite-only access; the host keeps the session in an encrypted HttpOnly cookie. |
| Authorization | Membership is Organization-scoped. Site access is derived from the owning Organization. |
| Secrets | CMS, preview, session, and webhook credentials stay server-side. |
| Public routing | Use `{siteSlug}.{ROOT_DOMAIN}/{pagePath}` as the only public structure. |
| Cache | Public content is cached and revalidated by known tags after publish changes. |
| Testing | Vitest covers units and integrations; Playwright covers browser flows. |
| Dashboard AI | Gemini streams non-mutating conversation, may run bounded read-only audit/media tools, or calls a narrow copy, section, or whole-Page proposal tool for explicit edits. Selection scope is server-enforced; approved operations reuse the editor reducer and regional lock/save path. Publishing remains human-only. |
| Database | SQLite is for local and early CMS work. Choose a persistent production database before launch. |
| Newsletter | The current CTA is presentation-only until a provider and consent flow are chosen. |
| Custom domains | Deferred until domain verification, TLS, canonical URLs, and reassignment rules are defined. |

## Open choices

- Production root domain and hosting arrangement.
- Whether content detail routes are needed after the Page renderer.
- Newsletter provider and consent requirements.
- Production database and migration plan.

When a decision changes, update the affected architecture, roadmap, quality checks, and implementation tests in the same change.
