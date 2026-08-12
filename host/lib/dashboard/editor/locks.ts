import type { DashboardEditLock } from "@/lib/dashboard/types";
import type { EditableSection } from "@/lib/dashboard/editor-validation";
import type { EditorRegionId } from "@/lib/site/editor-region";
import { sectionLabel } from "@/lib/dashboard/editor/section-config";
import { isStableSectionId } from "@/lib/dashboard/editor/section-identity";

export type EditorLockResource = "page" | "site";

export type EditorLockDescriptor = {
  resourceType: EditorLockResource;
  regionKey: string;
  label: string;
};

export type EditorLockLeaseManager = {
  ensureLocks: (descriptors: EditorLockDescriptor[]) => Promise<Map<string, DashboardEditLock>>;
  release: (descriptor: EditorLockDescriptor) => Promise<unknown> | unknown;
};

export const EDITOR_LOCK_HEARTBEAT_BATCH_SIZE = 100;

export function editorLockScopeKey(
  lockStateEndpoint: string,
  pageEndpoint: string,
  siteEndpoint: string,
  locale: string,
): string {
  return [lockStateEndpoint, pageEndpoint, siteEndpoint, locale].join("\u0000");
}

export function chunkEditorLockEntries<T>(entries: T[], size = EDITOR_LOCK_HEARTBEAT_BATCH_SIZE): T[][] {
  if (!Number.isInteger(size) || size <= 0) throw new Error("The lock batch size must be a positive integer.");
  const chunks: T[][] = [];
  for (let index = 0; index < entries.length; index += size) {
    chunks.push(entries.slice(index, index + size));
  }
  return chunks;
}

export function enqueueEditorLockMutation<T>(
  queue: Map<string, Promise<void>>,
  key: string,
  mutation: () => Promise<T>,
): Promise<T> {
  const previous = queue.get(key) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(mutation);
  const settled = next.then(() => undefined, () => undefined);
  queue.set(key, settled);
  void settled.then(() => {
    if (queue.get(key) === settled) queue.delete(key);
  });
  return next;
}

/**
 * Enqueue one operation behind all of the supplied lock keys and associate
 * the resulting promise with each key. This lets a batched heartbeat remain
 * ordered with acquire/release mutations without issuing one HTTP request
 * per lock.
 */
export function enqueueEditorLockBatchMutation<T>(
  queue: Map<string, Promise<void>>,
  keys: string[],
  mutation: () => Promise<T>,
): Promise<T> {
  const uniqueKeys = [...new Set(keys)];
  const previous = Promise.all(uniqueKeys.map((key) => queue.get(key) ?? Promise.resolve()));
  const next = previous.catch(() => undefined).then(mutation);
  const settled = next.then(() => undefined, () => undefined);

  for (const key of uniqueKeys) queue.set(key, settled);
  void settled.then(() => {
    for (const key of uniqueKeys) {
      if (queue.get(key) === settled) queue.delete(key);
    }
  });
  return next;
}

export function isValidEditorLockRegion(resourceType: unknown, regionKey: unknown): regionKey is string {
  if (
    (resourceType !== "page" && resourceType !== "site")
    || typeof regionKey !== "string"
    || regionKey.length > 160
  ) return false;
  if (resourceType === "site") return regionKey === "site-header" || regionKey === "site-footer";
  if (regionKey === "page-settings" || regionKey === "page-layout") return true;
  return regionKey.startsWith("page-section:") && isStableSectionId(regionKey.slice("page-section:".length));
}

export function filterValidEditorLocks(
  values: unknown[],
  expectedResourceType?: EditorLockResource,
): DashboardEditLock[] {
  const validLocks: DashboardEditLock[] = [];
  for (const value of values) {
    const lock = value && typeof value === "object" && !Array.isArray(value)
      ? value as Record<string, unknown>
      : null;
    const valid = Boolean(
      lock
      && isValidEditorLockRegion(lock.resourceType, lock.regionKey)
      && (!expectedResourceType || lock.resourceType === expectedResourceType),
    );
    if (!valid) {
      console.warn(`[dashboard-locks] Rejected malformed lock payload: ${JSON.stringify({
        resourceType: lock?.resourceType,
        regionKey: lock?.regionKey,
      })}.`);
      continue;
    }
    validLocks.push(lock as DashboardEditLock);
  }
  return validLocks;
}

export function editorLockDescriptor(
  region: EditorRegionId | null,
  sections: EditableSection[],
): EditorLockDescriptor {
  if (!region) {
    return { resourceType: "page", regionKey: "page-settings", label: "Page settings" };
  }
  if (region.kind === "page-settings") {
    return { resourceType: "page", regionKey: "page-settings", label: "Page settings" };
  }
  if (region.kind === "site-header") {
    return { resourceType: "site", regionKey: "site-header", label: "Site header" };
  }
  if (region.kind === "site-footer") {
    return { resourceType: "site", regionKey: "site-footer", label: "Site footer" };
  }
  const section = sections[region.sectionIndex];
  const sectionId = section?.sectionId;
  return {
    resourceType: "page",
    regionKey: isStableSectionId(sectionId) ? `page-section:${sectionId}` : "page-section:missing",
    label: section ? sectionLabel(section.__component) : "Page section",
  };
}

export function editorSelectionLockDescriptor(
  region: EditorRegionId,
  sections: EditableSection[],
  pageRegionVersions: Record<string, string>,
): EditorLockDescriptor {
  const descriptor = editorLockDescriptor(region, sections);
  const hasAuthoritativeRegionVersions = Object.prototype.hasOwnProperty.call(
    pageRegionVersions,
    "page-layout",
  );
  const isUnsavedSection = hasAuthoritativeRegionVersions
    && descriptor.resourceType === "page"
    && descriptor.regionKey.startsWith("page-section:")
    && !Object.prototype.hasOwnProperty.call(pageRegionVersions, descriptor.regionKey);

  // A newly added section only exists in client state until the layout is
  // saved. Its page-layout lease already protects it, while the CMS cannot
  // issue a section-specific lease for that ID yet. If an older editor payload
  // has no region-version snapshot, do not misclassify every saved section as
  // new and accidentally broaden its lock to page-layout.
  return isUnsavedSection ? structuralLockDescriptor() : descriptor;
}

export function structuralLockDescriptor(): EditorLockDescriptor {
  return { resourceType: "page", regionKey: "page-layout", label: "Page structure" };
}

export function editorLocksConflict(
  requested: Pick<EditorLockDescriptor, "resourceType" | "regionKey">,
  held: Pick<DashboardEditLock, "resourceType" | "regionKey">,
): boolean {
  if (requested.resourceType !== held.resourceType) return false;
  if (requested.regionKey === held.regionKey) return true;
  if (requested.resourceType !== "page") return false;

  const requestedSection = requested.regionKey.startsWith("page-section:");
  const heldSection = held.regionKey.startsWith("page-section:");
  return (requested.regionKey === "page-layout" && heldSection)
    || (requestedSection && held.regionKey === "page-layout");
}

export function findConflictingEditorLock<T extends Pick<DashboardEditLock, "resourceType" | "regionKey">>(
  requested: Pick<EditorLockDescriptor, "resourceType" | "regionKey">,
  locks: T[],
): T | null {
  // Prefer an exact lease when one exists so the UI reports the most specific
  // owner. The page-layout fallback mirrors the CMS hierarchy check that also
  // blocks layout-versus-section acquisitions.
  return locks.find((lock) => (
    lock.resourceType === requested.resourceType && lock.regionKey === requested.regionKey
  )) ?? locks.find((lock) => editorLocksConflict(requested, lock)) ?? null;
}

/**
 * A page-layout lease covers every page-section lease. Keeping both after a
 * structural save leaves redundant section leases alive, because that save is
 * submitted and released through page-layout only.
 */
export function minimalEditorLockDescriptors(
  descriptors: EditorLockDescriptor[],
): EditorLockDescriptor[] {
  const unique = [...new Map(descriptors.map((descriptor) => [
    lockMapKey(descriptor.resourceType, descriptor.regionKey),
    descriptor,
  ])).values()];
  const hasPageLayout = unique.some((descriptor) => (
    descriptor.resourceType === "page" && descriptor.regionKey === "page-layout"
  ));
  if (!hasPageLayout) return unique;
  return unique.filter((descriptor) => !(
    descriptor.resourceType === "page" && descriptor.regionKey.startsWith("page-section:")
  ));
}

export async function runWithEditorLocks<T>(
  descriptors: EditorLockDescriptor[],
  manager: EditorLockLeaseManager,
  operation: () => Promise<T>,
  missingLockMessage: (descriptor: EditorLockDescriptor) => string = (descriptor) => (
    `${descriptor.label} is currently being edited by another user.`
  ),
): Promise<T> {
  const required = minimalEditorLockDescriptors(descriptors);
  const acquired = await manager.ensureLocks(required);
  const missing = required.find((descriptor) => (
    !acquired.get(lockMapKey(descriptor.resourceType, descriptor.regionKey))?.leaseToken
  ));
  if (missing) {
    await Promise.all(required.map((descriptor) => manager.release(descriptor)));
    throw new Error(missingLockMessage(missing));
  }

  try {
    return await operation();
  } finally {
    await Promise.all(required.map((descriptor) => manager.release(descriptor)));
  }
}

export function editorLockDescriptorForKey(
  lock: Pick<DashboardEditLock, "resourceType" | "regionKey">,
  sections: EditableSection[],
): EditorLockDescriptor {
  if (lock.resourceType === "site") {
    return lock.regionKey === "site-footer"
      ? { resourceType: "site", regionKey: "site-footer", label: "Site footer" }
      : { resourceType: "site", regionKey: "site-header", label: "Site header" };
  }
  if (lock.regionKey === "page-layout") return structuralLockDescriptor();
  if (lock.regionKey === "page-settings") return editorLockDescriptor({ kind: "page-settings" }, sections);
  const match = lock.regionKey.match(/^page-section:(.+)$/);
  if (match) {
    const sectionIndex = sections.findIndex((section) => section.sectionId === match[1]);
    if (sectionIndex >= 0) return editorLockDescriptor({ kind: "page-section", sectionIndex }, sections);
    return { resourceType: "page", regionKey: lock.regionKey, label: "Page section" };
  }
  return { resourceType: "page", regionKey: lock.regionKey, label: "Page region" };
}

export function lockMapKey(resourceType: EditorLockResource, regionKey: string): string {
  return `${resourceType}:${regionKey}`;
}

export function lockReleaseEndpoint(
  endpoint: string,
): string {
  const queryIndex = endpoint.indexOf("?");
  const pathname = queryIndex >= 0 ? endpoint.slice(0, queryIndex) : endpoint;
  const query = queryIndex >= 0 ? endpoint.slice(queryIndex) : "";
  return `${pathname.replace(/\/$/, "")}/release${query}`;
}

export function isLockActive(lock: DashboardEditLock | null | undefined, now = Date.now()): boolean {
  return Boolean(lock && new Date(lock.expiresAt).getTime() > now);
}

function uniqueLocks(serverLocks: DashboardEditLock[]): DashboardEditLock[] {
  const byKey = new Map<string, DashboardEditLock>();
  for (const lock of serverLocks) {
    byKey.set(lockMapKey(lock.resourceType, lock.regionKey), lock);
  }
  return [...byKey.values()];
}

export function reconcileLockOwnership(
  serverLocks: DashboardEditLock[],
  ownedLocks: Map<string, DashboardEditLock>,
  currentUserId: number,
): { locks: DashboardEditLock[]; owned: Map<string, DashboardEditLock> } {
  const nextServerLocks = uniqueLocks(filterValidEditorLocks(serverLocks));
  const nextOwned = new Map(
    [...ownedLocks].filter(([, lock]) => isValidEditorLockRegion(lock.resourceType, lock.regionKey)),
  );
  const serverByKey = new Map(
    nextServerLocks.map((lock) => [lockMapKey(lock.resourceType, lock.regionKey), lock]),
  );
  for (const [key, owned] of nextOwned) {
    const server = serverByKey.get(key);
    if (!server || server.ownerUserId !== currentUserId) nextOwned.delete(key);
    else nextOwned.set(key, { ...owned, ...server, owned: true });
  }

  const locks = nextServerLocks.map((lock) => {
    const key = lockMapKey(lock.resourceType, lock.regionKey);
    const owned = lock.ownerUserId === currentUserId;
    const next = { ...lock, owned };
    if (owned) {
      // Ownership is user-scoped, so authenticated clients for the owner may
      // observe and renew the same active lease token. Preserve a locally held
      // token only as a compatibility fallback for responses that omit it.
      const held = nextOwned.get(key);
      nextOwned.set(key, {
        ...held,
        ...next,
        ...(held?.leaseToken && !next.leaseToken ? { leaseToken: held.leaseToken } : {}),
        owned: true,
      });
    }
    return next;
  });

  return {
    locks,
    owned: nextOwned,
  };
}
