import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const source = (relativePath: string) => readFileSync(path.join(process.cwd(), relativePath), "utf8");

describe("dashboard publishing concurrency contract", () => {
  it("checks revisions inside serialized page and site draft transactions", () => {
    const controller = source("../cms/src/api/dashboard/controllers/dashboard.ts");
    const locks = source("../cms/src/utils/dashboard-locks.ts");
    const index = source("../cms/src/index.ts");

    expect(controller).toContain("revisionConflict(expectedEditRevision(ctx), revision, 'page')");
    expect(controller).toContain("assertNoForeignEditLocks(strapi");
    expect(controller).toContain("ownerUserId: currentUserId");
    expect(controller).toContain("withLockedDraftRow(strapi, SITE_UID, authorization.site.documentId, locale");
    expect(controller).toContain("revisionConflict(expectedSiteEditRevision(ctx), siteRevision, 'site shell')");
    expect(controller).toContain("site = await strapi.documents(SITE_UID).publish({ documentId: authorization.site.documentId, locale })");
    expect(controller).toContain("page = await strapi.documents(PAGE_UID).publish({ documentId, locale })");
    expect(locks).toContain("export async function assertNoForeignEditLocks");
    expect(locks).toContain("export async function assertOwnedEditLocks");
    expect(index).toContain("withLockedDraftRow(strapi, PAGE_UID, documentId, locale, execute)");
    expect(index).toContain("['scheduled', 'processing']");
    expect(index).toContain("revalidateAfterCommit");
  });

  it("sends one combined page-and-shell publish request from the editor", () => {
    const persistence = source("../host/components/dashboard/editor/use-editor-persistence.ts");

    expect(persistence).toContain("publishSite: true");
    expect(persistence).toContain("siteEditRevision: latest.siteServerRevision");
    expect(persistence).toContain("await Promise.all([...acquiredLocks.values()].map((descriptor) => releaseLock(descriptor)))");
    expect(persistence).toContain("leaseToken: lock.leaseToken");
    expect(persistence).not.toContain("/sites/${encodeURIComponent(siteSlug)}/publish");
  });

  it("tracks the full acquired lock batch before either save request can fail", () => {
    const persistence = source("../host/components/dashboard/editor/use-editor-persistence.ts");
    const tracksBatch = persistence.indexOf("for (const descriptor of requestedLockDescriptors)");
    const startsPageSave = persistence.indexOf("if (pageDraftChanges.length)");

    expect(tracksBatch).toBeGreaterThan(-1);
    expect(startsPageSave).toBeGreaterThan(tracksBatch);
  });

  it("keeps lock release identity in the body-only fallback route", () => {
    const controller = source("../cms/src/api/dashboard/controllers/dashboard.ts");
    const locks = source("../host/components/dashboard/editor/use-editor-locks.ts");
    const lockHelpers = source("../host/lib/dashboard/editor/locks.ts");

    expect(controller).toContain("regionKey: data.regionKey ?? query.regionKey");
    expect(locks).toContain("releaseServerLock");
    expect(locks).toContain("leaseToken: lock.leaseToken");
    expect(locks).toContain("method: 'POST'");
    expect(lockHelpers).toContain("/release");
    expect(locks).not.toContain("keepalive: true");
  });

  it("binds heartbeats and releases to an opaque lease token", () => {
    const controller = source("../cms/src/api/dashboard/controllers/dashboard.ts");
    const locks = source("../cms/src/utils/dashboard-locks.ts");
    const schema = source("../cms/src/api/edit-lock/content-types/edit-lock/schema.json");

    expect(schema).toContain('"leaseToken"');
    expect(locks).toContain("randomBytes(32).toString('base64url')");
    expect(locks).toContain("const data = {");
    expect(locks).toContain("leaseToken,");
    expect(locks).toContain("leaseToken: existingLeaseToken");
    expect(locks).toContain("leaseToken: input.leaseToken");
    expect(locks).toContain("expiresAt: { $gt: now }");
    expect(locks).not.toContain("const lock = await assertOwnedEditLock(strapi, input, now)");
    expect(controller).toContain("leaseToken: lockLeaseToken(input.leaseToken)");
    expect(controller).toContain("leaseToken: lockLeaseToken(change.leaseToken)");
    expect(locks).toContain("lock.leaseToken !== input.leaseToken");
  });

  it("keeps one active lease token for the authenticated user", () => {
    const locks = source("../cms/src/utils/dashboard-locks.ts");
    const clientLocks = source("../host/lib/dashboard/editor/locks.ts");

    expect(locks).toContain("const existingLeaseToken = typeof existing.leaseToken === 'string'");
    expect(locks).toContain("leaseToken: existingLeaseToken");
    expect(clientLocks).toContain("Ownership is user-scoped");
  });

  it("deletes and counts the bounded batch of expired leases", () => {
    const locks = source("../cms/src/utils/dashboard-locks.ts");

    expect(locks).toContain(".deleteMany({");
    expect(locks).toContain("return Number(deleted?.count ?? 0)");
  });

  it("uses one bounded lock-state poll and one batched heartbeat round", () => {
    const editor = source("../host/components/dashboard/editor/use-editor-locks.ts");
    const routes = source("../cms/src/api/dashboard/routes/dashboard.ts");
    const locks = source("../cms/src/utils/dashboard-locks.ts");

    expect(editor).toContain("enqueueEditorLockBatchMutation");
    expect(editor).toContain("LOCK_REQUEST_TIMEOUT_MS");
    expect(editor).toContain("LOCK_REFRESH_INTERVAL_MS = 15_000");
    expect(editor).toContain("chunkEditorLockEntries(eligible, EDITOR_LOCK_HEARTBEAT_BATCH_SIZE)");
    expect(editor).toContain("heartbeatControllerRef.current?.abort()");
    expect(editor).toContain("document.addEventListener('visibilitychange'");
    expect(editor).not.toContain("setInterval");
    expect(editor).toContain("lockStateEndpoint");
    expect(routes).toContain("/pages/:pageDocumentId/editor-locks");
    expect(locks).toContain("export async function listEditLocksForResources");
    expect(locks).toContain("export async function heartbeatEditLocks");
  });

  it("uses stable section IDs and removes legacy lock identity fields", () => {
    const controller = source("../cms/src/api/dashboard/controllers/dashboard.ts");
    const editor = source("../cms/src/utils/dashboard-editor.ts");
    const locks = source("../cms/src/utils/dashboard-locks.ts");
    const schema = source("../cms/src/api/edit-lock/content-types/edit-lock/schema.json");

    expect(editor).toContain("page-section:${sectionIdForValue(section, index)}");
    expect(controller).toContain("nextSection.sectionId !== sectionId");
    expect(locks).toContain("expiresAt: { $gt: now }");
    expect(locks).not.toContain("limit: 100");
    expect(schema).not.toContain('"sessionId"');
    expect(schema).not.toContain('"tokenHash"');
  });

  it("invalidates client leases when editor scope changes and drains queued acquires", () => {
    const editor = source("../host/components/dashboard/editor/use-editor-locks.ts");

    expect(editor).toContain("const scopeKey = editorLockScopeKey(lockStateEndpoint, pageEndpoint, siteEndpoint, locale)");
    expect(editor).toContain("scopeVersionRef.current += 1");
    expect(editor).toContain("const pendingKeys = [...mutationQueueRef.current.keys()]");
    expect(editor).toContain("const pendingOperations = [...mutationQueueRef.current.values()]");
    expect(editor).toContain("await Promise.all([...pendingOperations, ...releaseOperations])");
    expect(editor).toContain("const stale =");
    expect(editor).toContain("|| shouldRelease");
  });

  it("fences scheduled publication state transitions and serializes the page publish", () => {
    const scheduler = source("../cms/src/api/scheduled-publication/services/scheduled-publication.ts");
    const dashboard = source("../cms/src/api/dashboard/controllers/dashboard.ts");

    expect(scheduler).toContain("status: 'scheduled', activeKey: expectedActiveKey");
    expect(scheduler).toContain("status: 'processing',");
    expect(scheduler).toContain("activeKey: schedule.activeKey");
    expect(scheduler).toContain("withLockedDraftRow(strapi, PAGE_UID, schedule.pageDocumentId, locale");
    expect(scheduler).toContain("SCHEDULE_CLAIM_HEARTBEAT_MS");
    expect(scheduler).toContain("if (!renewed) recordClaimLoss()");
    expect(scheduler).toContain("await requireScheduledClaim(trx)");
    expect(scheduler).toContain(".transacting(trx)");
    expect(scheduler).toContain("lockedAt: { $lt: staleBefore }");
    expect(dashboard).toContain("activeKey: randomUUID()");
    expect(dashboard).toContain("This scheduled publication changed while you were updating it.");
  });
});
