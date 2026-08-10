import { describe, expect, it } from "vitest";
import {
  editorLockDescriptor,
  reconcileLockOwnership,
  structuralLockDescriptor,
} from "@/lib/dashboard/editor/locks";
import type { DashboardEditLock } from "@/lib/dashboard/types";

const sections = [
  { __component: "blocks.article-feed" as const, heading: "Articles" },
  { __component: "blocks.image-banner" as const, heading: "Banner" },
];

describe("dashboard editor lock regions", () => {
  it("locks a content item through its parent block", () => {
    expect(editorLockDescriptor({
      kind: "content-item",
      sectionIndex: 0,
      collection: "articles",
      itemIndex: 2,
    }, sections)).toEqual({
      resourceType: "page",
      regionKey: "page-section:0",
      label: "Article feed",
    });
  });

  it("keeps page settings and the site shell in separate regions", () => {
    expect(editorLockDescriptor(null, sections).regionKey).toBe("page-settings");
    expect(editorLockDescriptor({ kind: "page-settings" }, sections)).toMatchObject({
      resourceType: "page",
      regionKey: "page-settings",
      label: "Page settings",
    });
    expect(editorLockDescriptor({ kind: "site-header" }, sections).regionKey).toBe("site-header");
    expect(editorLockDescriptor({ kind: "site-footer" }, sections).regionKey).toBe("site-footer");
    expect(structuralLockDescriptor().regionKey).toBe("page-layout");
  });

  it("reconciles ownership by user id after a refresh", () => {
    const key = "page:page-settings";
    const previous: DashboardEditLock = {
      lockId: "lock-1",
      resourceType: "page",
      resourceDocumentId: "page-1",
      locale: "en",
      regionKey: "page-settings",
      ownerUserId: 1,
      ownerName: "Alex",
      lastSeenAt: "2030-01-01T00:00:00.000Z",
      expiresAt: "2030-01-01T00:01:00.000Z",
      owned: true,
    };

    const result = reconcileLockOwnership([previous], new Map(), 1);

    expect(result.owned.has(key)).toBe(true);
    expect(result.locks[0]).toMatchObject({ ownerName: "Alex", ownerUserId: 1, owned: true });

    const foreign = reconcileLockOwnership([{ ...previous, ownerUserId: 2, ownerName: "Blair" }], new Map(), 1);
    expect(foreign.owned.has(key)).toBe(false);
    expect(foreign.locks[0]).toMatchObject({ ownerName: "Blair", owned: false });
  });
});
