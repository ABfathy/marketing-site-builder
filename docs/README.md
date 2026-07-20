# Marketing Site Builder Documentation

This folder is the working product and engineering specification for the marketing site builder. It is intentionally separate from application code: these documents describe the target behavior, the current CMS baseline, implementation sequencing, and the verification required for each milestone.

## Documents

1. [System specification](./specification/01-system-specification.md) - product boundaries, architecture, content model, request flows, security, caching, preview, and operational requirements.
2. [Work breakdown](./specification/02-work-breakdown.md) - phased implementation plan with dependencies, task IDs, acceptance criteria, and the recommended order of work.
3. [Test and acceptance checklist](./specification/03-test-and-acceptance-checklist.md) - test strategy, fixtures, scenario matrix, release gates, and definition of done.
4. [Decision log](./specification/04-decision-log.md) - decisions already made by the current design, assumptions for the first frontend milestone, and questions requiring product confirmation.

## Source material and baseline

- [Current content-model diagrams and specification](./Content-Model%20Diagrams%20and%20Specification.pdf)
- The attached system outline supplied during planning
- The implemented schemas and custom validation under `cms/src/`
- The seeded marketing fixtures under `cms/data/` and `cms/scripts/`
- The current Next.js host under `host/`

## Current status

The CMS starter is the current foundation. The host is still the default Next.js scaffold. The next implementation milestone is therefore the public multi-tenant renderer and its delivery boundary, not another CMS redesign.

These documents are a living contract. When implementation proves that a requirement or interface needs to change, update the specification and decision log in the same change as the code.
