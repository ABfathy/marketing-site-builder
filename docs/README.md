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

The first published-delivery vertical slice is implemented: Strapi exposes the explicit published render-data boundary, and the Next.js host renders the seeded Atelier and Meridian tenants through subdomain-shaped local URLs plus the localhost path fallback. The Atelier renderer now follows the root design reference for its layout composition, and existing draft/publish validation preserves the draft Site relation. Preview, webhook revalidation, article/detail routes, newsletter delivery, custom domains, and the separate dashboard remain later milestones.

These documents are a living contract. When implementation proves that a requirement or interface needs to change, update the specification and decision log in the same change as the code.
