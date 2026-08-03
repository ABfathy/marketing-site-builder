# Marketing Site Builder Documentation

This folder is the working product and engineering specification for the marketing site builder. It is intentionally separate from application code: these documents describe the target behavior, the current CMS baseline, implementation sequencing, and the verification required for each milestone.

## Documents

1. [Implementation contract freeze](./specification/00-contract-freeze.md) - the exact URL, delivery, editing, testing, caching, and webhook contracts for the first coding slice.
2. [System specification](./specification/01-system-specification.md) - product boundaries, architecture, content model, request flows, security, caching, preview, and operational requirements.
3. [Work breakdown](./specification/02-work-breakdown.md) - phased implementation plan with dependencies, task IDs, acceptance criteria, and the recommended order of work.
4. [Test and acceptance checklist](./specification/03-test-and-acceptance-checklist.md) - test strategy, fixtures, scenario matrix, release gates, and definition of done.
5. [Decision log](./specification/04-decision-log.md) - decisions already made by the current design, assumptions for the first frontend milestone, and questions requiring product confirmation.

## Source material and baseline

- [Current content-model diagrams and specification](./Content-Model%20Diagrams%20and%20Specification.pdf)
- `design/` - visual design references to be added at the repository root and mapped to implementation tasks.
- The attached system outline supplied during planning
- The implemented schemas and custom validation under `cms/src/`
- The seeded marketing fixtures under `cms/data/` and `cms/scripts/`
- The current Next.js host under `host/`

## Current status

 M1 published delivery is complete, and the M2 renderer implementation is complete for the seeded Atelier, Meridian, and Signal tenants: Site-scoped published delivery, local subdomain/path routing, all current Page blocks, three theme presets, Site shell, metadata, responsive layouts, and committed visual baselines are present.

M2 acceptance hardening still needs broader accessibility/security coverage and a clean end-to-end verification run. The authenticated dashboard now provides Organization/Site access, role-aware page editing, private draft rendering in the in-editor canvas, media selection, publish/unpublish controls, membership management, audit events, and signed public-cache revalidation. Public Draft Mode URLs are intentionally not part of the product; full feed relation selectors, complete Site-shell editing, related-content invalidation, article/detail routes, newsletter delivery, and custom domains remain later work.
