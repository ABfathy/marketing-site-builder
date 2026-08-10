import type { DashboardEditLock } from "@/lib/dashboard/types";
import type { EditableSection } from "@/lib/dashboard/editor-validation";
import type { EditorRegionId } from "@/lib/site/editor-region";
import { sectionLabel } from "@/lib/dashboard/editor/section-config";

export type EditorLockResource = "page" | "site";

export type EditorLockDescriptor = {
  resourceType: EditorLockResource;
  regionKey: string;
  label: string;
};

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
  return {
    resourceType: "page",
    regionKey: `page-section:${region.sectionIndex}`,
    label: section ? sectionLabel(section.__component) : "Page section",
  };
}

export function structuralLockDescriptor(): EditorLockDescriptor {
  return { resourceType: "page", regionKey: "page-layout", label: "Page structure" };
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
  const match = lock.regionKey.match(/^page-section:(\d+)$/);
  if (match) {
    return editorLockDescriptor({ kind: "page-section", sectionIndex: Number(match[1]) }, sections);
  }
  return { resourceType: "page", regionKey: lock.regionKey, label: "Page region" };
}

export function lockMapKey(resourceType: EditorLockResource, regionKey: string): string {
  return `${resourceType}:${regionKey}`;
}

export function isLockActive(lock: DashboardEditLock | null | undefined, now = Date.now()): boolean {
  return Boolean(lock && new Date(lock.expiresAt).getTime() > now);
}

export function reconcileLockOwnership(
  serverLocks: DashboardEditLock[],
  ownedLocks: Map<string, DashboardEditLock>,
  currentUserId: number,
): { locks: DashboardEditLock[]; owned: Map<string, DashboardEditLock> } {
  const nextOwned = new Map(ownedLocks);
  const serverByKey = new Map(
    serverLocks.map((lock) => [lockMapKey(lock.resourceType, lock.regionKey), lock]),
  );
  for (const [key, owned] of nextOwned) {
    const server = serverByKey.get(key);
    if (!server || server.ownerUserId !== currentUserId) nextOwned.delete(key);
    else nextOwned.set(key, { ...owned, ...server, owned: true });
  }

  const locks = serverLocks.map((lock) => {
    const owned = lock.ownerUserId === currentUserId;
    const next = { ...lock, owned };
    if (owned) nextOwned.set(lockMapKey(lock.resourceType, lock.regionKey), next);
    return next;
  });

  return {
    locks,
    owned: nextOwned,
  };
}
