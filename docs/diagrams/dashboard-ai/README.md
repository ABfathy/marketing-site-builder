# Dashboard AI pet

![Dashboard AI pet](./dashboard-ai.svg)

Miko is a host-side assistant mounted in the Page editor. The browser sends a
bounded Page snapshot and the editor's current scope to `POST /api/ai/chat`.
The host authenticates the session, reads the Page, editor state, and authorized
Site media again through the dashboard API, and only then builds the model
prompt.

## Conversation path

- Gemini can return streamed text and provider thought summaries for ordinary
  questions, critique, and brainstorming.
- An explicit audit or media request can trigger the host-executed
  `audit_page` or `search_site_media` read tool.
- An explicit edit can call `propose_copy_edit`, `propose_section_edit`, or
  `propose_page_edits`. These tools only create a reviewable candidate. The
  complete candidate is validated against the block registry, selected scope,
  media allow-list, revisions, and region versions before the browser sees a
  `proposal` event.
- The provider has no CMS mutation or publication path. It cannot save, publish,
  schedule, upload, or change Site headers and footers.

## Approval path

The proposal opens in the editor's full-width Changes tab with field-level
before/after values and warnings. Applying it is still an editor action:

1. The editor rechecks the local snapshot, CMS revision, locale, and affected
   region versions.
2. It acquires only the regional or structural leases required by the proposal.
3. One reducer update enters the existing draft save path.
4. Strapi performs the authoritative lease and stale-base checks before saving.
5. Undo uses the saved before-snapshot, repeats the same checks, and saves
   through that same path. Newer work is never overwritten.

## Trust boundary and failure behavior

Browser identifiers are routing hints; the host resolves organization, Site,
Page, role, media, and revisions again. Viewers and stale Page snapshots are
rejected before a provider request. Origin, body-size, conversation, and rate
limits are checked at the AI route. Model output is untrusted JSON and cannot
become an editor change until the application validator accepts it.

If the feature flag, Google Cloud project, ADC credentials, IAM role, model, or
quota is unavailable, the route fails closed. Lock conflicts and stale
proposals stop the apply operation and ask the editor to regenerate instead of
overwriting newer work.

## Code

- [AI chat route](../../../host/app/api/ai/chat/route.ts)
- [AI request and origin checks](../../../host/lib/dashboard/ai/request.ts)
- [Authorized Page context](../../../host/lib/dashboard/ai/context.server.ts)
- [Prompt and tool contract](../../../host/lib/dashboard/ai/prompt.ts)
- [Gemini provider](../../../host/lib/dashboard/ai/provider.ts)
- [Read-only tool runtime](../../../host/lib/dashboard/ai/tool-runtime.server.ts)
- [Proposal validation and apply model](../../../host/lib/dashboard/ai/proposal.ts)
- [Miko panel](../../../host/components/dashboard/ai/dashboard-ai-pet.tsx)
- [Changes review](../../../host/components/dashboard/editor/editor-ai-changes.tsx)
- [Editor apply, save, and undo](../../../host/components/dashboard/editor/page-editor.tsx)

See the [Dashboard AI feature note](../../dashboard-ai.md) for setup, artwork,
data handling, rollout, and the complete proposal contract.

[Open the SVG](./dashboard-ai.svg) · [Open the editable Excalidraw source](./dashboard-ai.excalidraw.json)
