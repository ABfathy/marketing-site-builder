# Project docs

Use this map to find the source of truth for a feature or system boundary:

| Document | Use it for |
| --- | --- |
| [Project](./project.md) | Scope, flows, goals, and simple success checks. |
| [Architecture](./architecture.md) | App boundaries, request flows, and rules for new content. |
| [Roadmap](./roadmap.md) | The current work queue and what comes later. |
| [Quality](./quality.md) | Commands and behavior checks before a change is done. |
| [Decisions](./decisions.md) | Choices that affect code, data, or deployment. |
| [Dashboard AI pet](./dashboard-ai.md) | Setup, tools, trust boundary, proposal contract, review, save, undo, and rollout. |
| [System diagrams](./diagrams/README.md) | Plain-language pictures of the main requests, data, and editing flows. |

## Suggested reading paths

- New contributor: [Project](./project.md) → [Architecture](./architecture.md) →
  [System overview](./diagrams/system-overview/README.md) → [Quality](./quality.md).
- Dashboard editor: [Dashboard request](./diagrams/dashboard-request/README.md) →
  [Editor locks](./diagrams/editor-locks-and-concurrency/README.md).
- Dashboard AI: [Dashboard AI pet](./dashboard-ai.md) →
  [AI request and approval diagram](./diagrams/dashboard-ai/README.md) →
  [AI browser checks](./quality.md#browser-checks).
- Publishing: [Publish and refresh](./diagrams/publish-and-revalidate/README.md) →
  [Next.js rendering and cache](./diagrams/nextjs-rendering/README.md).

The PDF in this folder is a visual reference. The Markdown files above are the
current project notes.

Keep one fact in one document. Update the relevant page when behavior or scope changes instead of adding a duplicate note.
