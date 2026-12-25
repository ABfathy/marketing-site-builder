# Dashboard AI pet

## Purpose

The Dashboard AI pet is a conversational Page partner. It streams answers to
questions without altering the draft and turns only explicit editing requests
into reviewable proposals. It never publishes, schedules, uploads media, edits
the Site shell, or writes to Strapi without an editor approving the proposal.

The first release supports:

- Page settings and SEO changes.
- Copy, presentation, and layout changes in existing Page sections.
- Selected section and collection-item edits.
- New sections from registry entries whose `addable` flag is `true`.
- Existing Site media references.

The request, trust-boundary, review, apply, and undo paths are shown in the
[Dashboard AI diagram](./diagrams/dashboard-ai/README.md).

AI-assisted Page creation is intentionally not part of the pilot. The Page list
keeps the deterministic manual New Page flow; generated Pages can be revisited
after templates and approval-based media selection are available.

## Existing project structure

The repository contains two applications with separate dependencies and
lockfiles:

```text
marketing-site-builder/
├── cms/                         Strapi 5 CMS and private dashboard API
│   ├── src/api/                 Content types, controllers, routes, services
│   ├── src/components/          Reusable Strapi fields and Page blocks
│   ├── src/utils/               Dashboard access, revisions, locks, delivery
│   ├── database/migrations/     Revision, section-ID, and lock migrations
│   ├── data/                    Seeded non-sensitive demo content and media
│   └── scripts/                 Seed and runtime verification scripts
├── host/                        Next.js 16 App Router application
│   ├── app/(auth)/              Login and invitation routes
│   ├── app/(dashboard)/         Private Organization/Site/Page dashboard
│   ├── app/(sites)/             Public multi-tenant Site renderer
│   ├── app/api/                 Auth, dashboard BFF, and revalidation handlers
│   ├── components/dashboard/    Dashboard shell, lists, editor, and inspectors
│   ├── components/blocks/       Public and editor-preview block renderers
│   ├── lib/auth/                Sealed session cookie and Strapi refresh bridge
│   ├── lib/dashboard/           Dashboard contracts, editor state, locks, save
│   ├── lib/cms/                 CMS delivery clients and shared CMS types
│   └── tests/                   Vitest contracts and Playwright journeys
├── shared/block-registry.json   Source of truth for block capabilities
├── scripts/                     Registry sync and CMS runtime orchestration
└── docs/                        Architecture, decisions, quality, and diagrams
```

The editor already has the primitives this feature needs:

- `editorReducer` is the only local Page/Site draft state transition boundary.
- `useEditorPersistence` computes changed Page regions, acquires only their
  leases, submits base revisions/region versions, saves, and releases leases.
- `useEditorLocks` owns short-lived regional leases and collaborator presence.
- The Strapi dashboard controller repeats membership, role, Site, Page, lock,
  component, revision, and region-version checks at the authoritative boundary.
- `shared/block-registry.json` and its generated host/CMS outputs define block
  defaults, addability, fields, media paths, relations, and required values.

The AI feature extends those paths; it does not create a second editor or save
protocol.

## Request and trust boundary

```text
current browser tab
  -> POST /api/ai/chat with brief + bounded local Page snapshot
  -> verify same-origin request and sealed dashboard session
  -> fetch Page role/editor/media through the authenticated Strapi dashboard API
  -> reject viewers, cross-Site targets, and stale CMS revisions
  -> build a compact prompt from the verified Page, locale, registry,
     selected region, Site metadata, and the bounded local snapshot
  -> Gemini on Agent Platform through @google/genai + ADC
  -> Gemini answers directly, runs a bounded read-only tool loop,
     or calls one review-only mutation tool
  -> application validation and registry allow-listing for tool arguments
  -> emit an atomic proposal anchored to CMS revisions + local fingerprint
```

Organization, Site, Page, role, revision, registry, and media authorization are
never accepted from the model. Browser identifiers are routing hints only; the
server resolves them again through Strapi's authenticated dashboard endpoints.
The browser never receives a Google credential. The host uses Application
Default Credentials (ADC) and explicitly creates `GoogleGenAI` with
`enterprise: true`, the configured Google Cloud project/location, and API
version `v1`. This selects the Agent Platform backend
(`aiplatform.googleapis.com`), not the API-key-backed Gemini Developer API.

Natural-language output is streamed end to end through a Web `ReadableStream`
as `thought_delta`, `text_delta`, `tool_status`, `message_complete`, `error`, and `done` events. Proposal tool
arguments are never streamed to the browser: the complete candidate must pass
the application validator before one atomic `proposal` event is emitted. The
pet UI uses the maintained Vercel AI Elements `Conversation`, `Message`, and
`PromptInput` primitives, so scrolling, streaming-friendly message rendering,
and prompt keyboard behavior are not bespoke controls.

The mounted chat keeps up to 20 messages (10 user/assistant exchanges) for
continuity. Outgoing history is bounded to 48,000 characters; oversized model
replies are compacted to their beginning and end for future context while the
full reply remains visible in the panel. This keeps longer conversations within
the request and Page-prompt budgets.

The provider uses validated function-calling mode with five capabilities:

- `audit_page`: deterministic required-content, SEO, and image-alt checks.
- `search_site_media`: read-only search over the current Site's authorized media.
- `propose_copy_edit`: one text field on Page settings, a section, or an item.
- `propose_section_edit`: multiple fields on one existing section.
- `propose_page_edits`: multi-region, Page-settings, or add-section proposals.

Read-only calls execute on the host and their bounded results are returned to
Gemini for a final streamed answer or, when the user explicitly requested an
edit, one proposal. The provider allows at most three read-tool steps. Questions,
critique, brainstorming, and ambiguous requests remain natural-language text.
The prompt carries the exact proposal contract, and the application remains the
authoritative parser, allow-list, relation/media guard, scope guard, and revision
boundary.

The editor exposes `Selection` and `Whole page` scope. Selection scope is not a
prompt preference: after proposal validation, the server rejects any operation
outside the exact selected Page settings, section, or collection item. Headers
and footers cannot be used as an editable selection scope.

## Google Cloud setup

The pilot uses the Google Cloud Agent Platform API and is eligible to consume
Google Cloud trial credit; it does not use a Google AI Studio API key.

1. Select a billing-enabled Google Cloud project.
2. Enable `aiplatform.googleapis.com` (shown as **Agent Platform API** in the
   current API Library; older Google Cloud screens and IAM text may still say
   **Vertex AI**).
3. Grant the host runtime service account `roles/aiplatform.user` at the project
   or a narrower supported scope.
4. Configure the host environment:

   ```bash
   DASHBOARD_AI_ENABLED=true
   GOOGLE_CLOUD_PROJECT=your-project-id
   GOOGLE_CLOUD_LOCATION=global
   GOOGLE_GENAI_USE_ENTERPRISE=true
   GEMINI_MODEL=gemini-3.5-flash
   ```

5. For local development, authenticate ADC with the Google Cloud CLI:

   ```bash
   gcloud auth application-default login
   gcloud auth application-default set-quota-project your-project-id
   ```

6. In staging/production, use the platform's attached service account or
   Workload Identity. Do not copy a service-account key into the repository or
   expose `GOOGLE_APPLICATION_CREDENTIALS` to the browser.

The SDK and route fail closed when the feature flag, project, ADC credentials,
IAM role, model, or quota is missing. `GOOGLE_CLOUD_LOCATION=global` provides
the broadest model availability; use a supported regional endpoint when data
residency requires one.

## Proposal contract

A proposal contains a summary, explanation, warnings, a base snapshot, and a
bounded list of typed operations:

- `update_page_settings`: title, path, page type, and SEO fields only.
- `add_section`: one registry-approved addable block at an explicit position.
- `update_section`: allow-listed fields on an existing stable section ID.
- `update_item`: allow-listed fields on an existing item in a section.

Relations are not changed in v1. Media values must reference an asset returned
by `search_site_media` or already present in verified Page context. Unknown blocks, fields, enum values,
section IDs, item indexes, media references, and extra object keys are rejected.
JSON model output is always treated as untrusted input.

## Pet interface and artwork

Miko opens as an anchored conversation panel above the draggable character.
Incoming text renders incrementally and the composer can stop an active stream.
An exterior arrow icon on the side opposite the thought bubble tucks Miko into
a container-free peeking pose on the right screen edge; clicking the pose
untucks her. Tucking is only a display preference: it
closes the panel without cancelling an active response, pauses hidden thought
rotation and notice expiry, and restores the current state when Miko is
untucked. The tucked preference is stored in `localStorage`, survives editor
navigation and reloads, and gracefully falls back to tab-only state when
browser storage is unavailable.
Gemini 3.5 thought summaries stream separately from answer text into a bounded,
collapsible reasoning card; they are provider summaries rather than raw private
reasoning. When the panel is closed, completed summary sentences rotate in a
compact bubble without being announced token by token. Deterministic phase copy
covers models or turns that return no summary. Completion and cancellation
notices expire, while proposal, error, and session-expiry notices remain until
seen or dismissed. Read-tool activity such as auditing and media search is shown in the panel. The
scope bar names the current editor selection and makes broader access explicit.
Proposal review lives in the editor's full-width `Changes` tab rather than the
chat: it shows complete field-level before/after values, word highlighting,
warnings, and approval actions. An open chat closes when a proposal is ready so
it never covers those actions; the conversation is kept for when Miko is opened
again. On narrow screens both the panel and Changes view remain within the
viewport.

The character is an original eight-frame pixel-art sprite sheet stored at
`host/public/ai/miko-sprites.png`. It covers idle/blink, thinking, proposal
ready, applying, saved, error/conflict/session expiry, and dragging. CSS uses
nearest-neighbor rendering and disables sprite animation when reduced motion is
requested. The dedicated right-edge pose is stored at
`host/public/ai/miko-tucked.png` and preserves the same character and palette.
No third-party character artwork or unclear asset license is shipped.

## Apply, save, and undo

The task panel renders a task-level before/after diff. On approval it:

1. Confirms the Page document, locale, CMS edit revision, region versions, local
   reducer revision, and local snapshot fingerprint still match the proposal.
2. Resolves the affected Page lock descriptors and acquires only those leases.
3. Stores the pre-apply Page data in tab memory.
4. Dispatches one reducer Page change, marking it structural when sections were
   added or reordered.
5. Calls the existing draft save path, which performs the authoritative lease
   and stale-base checks and releases the leases.

Immediate undo repeats the staleness check against the saved after-snapshot,
dispatches the before-snapshot through the reducer, and saves through the same
path. A conflict never overwrites newer work; the user is asked to regenerate.

## Session, rollout, and data handling

Conversation messages and undo snapshots live only in the mounted dashboard
tab. No chat content type or chat browser storage is used; only the boolean
Miko tucked/untucked display preference is persisted locally. `DASHBOARD_AI_ENABLED`
gates both UI and API behavior. `GOOGLE_CLOUD_PROJECT`,
`GOOGLE_CLOUD_LOCATION`, and `GEMINI_MODEL` are server-only runtime settings;
ADC supplies the credential at runtime.

CI uses a deterministic provider mock. A live provider check belongs in staging
only. The pilot assumes non-sensitive fixture content. Production rollout must
revisit Agent Platform data-use and logging configuration, quotas, billing,
abuse controls, retention, and durable distributed rate limiting.

## Code map

- [AI chat route](../host/app/api/ai/chat/route.ts)
- [Request validation and origin checks](../host/lib/dashboard/ai/request.ts)
- [Authorized Page context](../host/lib/dashboard/ai/context.server.ts)
- [Prompt and tool contract](../host/lib/dashboard/ai/prompt.ts)
- [Gemini provider](../host/lib/dashboard/ai/provider.ts)
- [Read-only tool runtime](../host/lib/dashboard/ai/tool-runtime.server.ts)
- [Proposal validation and application model](../host/lib/dashboard/ai/proposal.ts)
- [Miko panel](../host/components/dashboard/ai/dashboard-ai-pet.tsx)
- [Changes review](../host/components/dashboard/editor/editor-ai-changes.tsx)
- [Editor apply, save, and undo](../host/components/dashboard/editor/page-editor.tsx)
