import { describe, expect, it, vi } from "vitest";
import {
  chunkEditorLockEntries,
  editorLockScopeKey,
  enqueueEditorLockBatchMutation,
  editorLockDescriptor,
  editorSelectionLockDescriptor,
  enqueueEditorLockMutation,
  filterValidEditorLocks,
  findConflictingEditorLock,
  isValidEditorLockRegion,
  lockReleaseEndpoint,
  minimalEditorLockDescriptors,
  reconcileLockOwnership,
  runWithEditorLocks,
  structuralLockDescriptor,
} from "@/lib/dashboard/editor/locks";
import type { DashboardEditLock } from "@/lib/dashboard/types";

const sections = [
  { __component: "blocks.article-feed" as const, sectionId: "section-articles", heading: "Articles" },
  { __component: "blocks.image-banner" as const, sectionId: "section-banner", heading: "Banner" },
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
      regionKey: "page-section:section-articles",
      label: "Article feed",
    });
  });

  it("keeps a section lock attached to the section when its position changes", () => {
    const reordered = [sections[1], sections[0]];

    expect(editorLockDescriptor({ kind: "page-section", sectionIndex: 1 }, reordered)).toMatchObject({
      resourceType: "page",
      regionKey: "page-section:section-articles",
    });
  });

  it("uses the layout lock when selecting a newly created unsaved section", () => {
    const created = { __component: "blocks.hero" as const, sectionId: "section-new" };

    expect(editorSelectionLockDescriptor(
      { kind: "page-section", sectionIndex: 0 },
      [created],
      { "page-layout": "layout-version" },
    )).toEqual(structuralLockDescriptor());
  });

  it("uses the section lock once the section exists in the saved draft", () => {
    const created = { __component: "blocks.hero" as const, sectionId: "section-new" };

    expect(editorSelectionLockDescriptor(
      { kind: "page-section", sectionIndex: 0 },
      [created],
      {
        "page-layout": "layout-version",
        "page-section:section-new": "section-version",
      },
    )).toMatchObject({
      resourceType: "page",
      regionKey: "page-section:section-new",
    });
  });

  it("does not treat every saved section as structural when region versions are unavailable", () => {
    expect(editorSelectionLockDescriptor(
      { kind: "page-section", sectionIndex: 0 },
      sections,
      {},
    )).toMatchObject({
      resourceType: "page",
      regionKey: "page-section:section-articles",
    });
  });

  it("drops section leases when a layout lease already covers the structural change", () => {
    expect(minimalEditorLockDescriptors([
      editorLockDescriptor({ kind: "page-section", sectionIndex: 0 }, sections),
      structuralLockDescriptor(),
      editorLockDescriptor({ kind: "page-settings" }, sections),
    ])).toEqual([
      structuralLockDescriptor(),
      editorLockDescriptor({ kind: "page-settings" }, sections),
    ]);
  });

  it("shows a page-layout lease as the conflict for every page section", () => {
    const layoutLock: DashboardEditLock = {
      lockId: "layout-lock",
      resourceType: "page",
      resourceDocumentId: "page-1",
      locale: "en",
      regionKey: "page-layout",
      ownerUserId: 2,
      ownerName: "Blair",
      lastSeenAt: "2030-01-01T00:00:00.000Z",
      expiresAt: "2030-01-01T00:01:00.000Z",
    };
    const bannerLock: DashboardEditLock = {
      ...layoutLock,
      lockId: "banner-lock",
      regionKey: "page-section:section-banner",
    };

    expect(findConflictingEditorLock(
      editorLockDescriptor({ kind: "page-section", sectionIndex: 0 }, sections),
      [layoutLock],
    )).toBe(layoutLock);
    expect(findConflictingEditorLock(structuralLockDescriptor(), [bannerLock])).toBe(bannerLock);
    expect(findConflictingEditorLock(
      editorLockDescriptor({ kind: "page-section", sectionIndex: 0 }, sections),
      [bannerLock],
    )).toBeNull();
    expect(findConflictingEditorLock(
      editorLockDescriptor({ kind: "page-settings" }, sections),
      [layoutLock],
    )).toBeNull();
  });

  it("releases every AI operation lease even when the operation fails", async () => {
    const descriptors = [
      structuralLockDescriptor(),
      editorLockDescriptor({ kind: "page-settings" }, sections),
    ];
    const released: string[] = [];
    const ensureLocks = vi.fn(async () => new Map(descriptors.map((descriptor, index) => [
      `${descriptor.resourceType}:${descriptor.regionKey}`,
      {
        lockId: `lock-${index}`,
        resourceType: descriptor.resourceType,
        resourceDocumentId: "page-1",
        locale: "en" as const,
        regionKey: descriptor.regionKey,
        leaseToken: `lease-${index}`,
        ownerUserId: 1,
        ownerName: "Alex",
        lastSeenAt: "2030-01-01T00:00:00.000Z",
        expiresAt: "2030-01-01T00:01:00.000Z",
      },
    ])));

    await expect(runWithEditorLocks(
      descriptors,
      {
        ensureLocks,
        release: async (descriptor) => {
          released.push(`${descriptor.resourceType}:${descriptor.regionKey}`);
        },
      },
      async () => {
        throw new Error("save failed");
      },
    )).rejects.toThrow("save failed");

    expect(released).toEqual([
      "page:page-layout",
      "page:page-settings",
    ]);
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

  it("changes the local lock scope when the page endpoint or locale changes", () => {
    const englishPage = editorLockScopeKey("/locks/page-1", "/page-1/locks", "/site-1/locks", "en");
    expect(editorLockScopeKey("/locks/page-1", "/page-1/locks", "/site-1/locks", "ar")).not.toBe(englishPage);
    expect(editorLockScopeKey("/locks/page-2", "/page-2/locks", "/site-1/locks", "en")).not.toBe(englishPage);
  });

  it("uses a body-only release endpoint without putting the lease token in the URL", () => {
    expect(lockReleaseEndpoint("/api/locks"))
      .toBe("/api/locks/release");
    expect(lockReleaseEndpoint("/api/locks"))
      .toBe("/api/locks/release");
    expect(lockReleaseEndpoint("/api/locks?site=signal"))
      .toBe("/api/locks/release?site=signal");
  });

  it("serializes mutations for one lock key while allowing other keys to proceed", async () => {
    const queue = new Map<string, Promise<void>>();
    const events: string[] = [];
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const first = enqueueEditorLockMutation(queue, "page:page-section:section-articles", async () => {
      events.push("first:start");
      await firstGate;
      events.push("first:end");
    });
    const second = enqueueEditorLockMutation(queue, "page:page-section:section-articles", async () => {
      events.push("second");
    });
    const other = enqueueEditorLockMutation(queue, "site:site-header", async () => {
      events.push("other");
    });

    await other;
    expect(events).toEqual(["first:start", "other"]);
    releaseFirst();
    await Promise.all([first, second]);
    expect(events).toEqual(["first:start", "other", "first:end", "second"]);
  });

  it("runs a batched mutation once after all lock-key mutations settle", async () => {
    const queue = new Map<string, Promise<void>>();
    const events: string[] = [];
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const first = enqueueEditorLockMutation(queue, "page:page-settings", async () => {
      events.push("first:start");
      await firstGate;
      events.push("first:end");
    });
    const second = enqueueEditorLockMutation(queue, "site:site-header", async () => {
      events.push("second");
    });
    const batch = enqueueEditorLockBatchMutation(
      queue,
      ["page:page-settings", "site:site-header"],
      async () => {
        events.push("batch");
      },
    );

    await Promise.resolve();
    expect(events).not.toContain("batch");
    releaseFirst();
    await Promise.all([first, second, batch]);
    expect(events.filter((event) => event === "batch")).toHaveLength(1);
    expect(events.indexOf("first:end")).toBeLessThan(events.indexOf("batch"));
  });

  it("keeps every heartbeat request within the server batch limit", () => {
    const entries = Array.from({ length: 205 }, (_, index) => index);
    expect(chunkEditorLockEntries(entries)).toEqual([
      Array.from({ length: 100 }, (_, index) => index),
      Array.from({ length: 100 }, (_, index) => index + 100),
      [200, 201, 202, 203, 204],
    ]);
  });

  it("accepts only regions supported by their resource type", () => {
    expect(isValidEditorLockRegion("page", "page-settings")).toBe(true);
    expect(isValidEditorLockRegion("page", "page-layout")).toBe(true);
    expect(isValidEditorLockRegion("page", "page-section:section-articles")).toBe(true);
    expect(isValidEditorLockRegion("site", "site-header")).toBe(true);
    expect(isValidEditorLockRegion("site", "site-footer")).toBe(true);
    expect(isValidEditorLockRegion("page", "site-header")).toBe(false);
    expect(isValidEditorLockRegion("site", "page-settings")).toBe(false);
    expect(isValidEditorLockRegion("page", "page-section:bad")).toBe(false);
    expect(isValidEditorLockRegion("page", "page-section:12")).toBe(false);
  });

  it("filters malformed lock payloads and logs their resource and region", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      const valid = {
        resourceType: "page",
        regionKey: "page-settings",
      };
      const result = filterValidEditorLocks([
        valid,
        { resourceType: "page", regionKey: "site-header" },
        { resourceType: "site", regionKey: "site-footer" },
      ], "page");

      expect(result).toEqual([valid]);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('"regionKey":"site-header"'));
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('"resourceType":"site"'));
    } finally {
      warn.mockRestore();
    }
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

    const refreshed = reconcileLockOwnership([previous], result.owned, 1);
    expect(refreshed.owned.get(key)?.leaseToken).toBeUndefined();

    const withToken = new Map([[key, { ...previous, leaseToken: "lease-a" }]]);
    const tokenPreserved = reconcileLockOwnership([previous], withToken, 1);
    expect(tokenPreserved.owned.get(key)?.leaseToken).toBe("lease-a");

    const sharedUserLease = reconcileLockOwnership(
      [{ ...previous, leaseToken: "lease-shared" }],
      new Map(),
      1,
    );
    expect(sharedUserLease.owned.get(key)?.leaseToken).toBe("lease-shared");

    const foreign = reconcileLockOwnership([{ ...previous, ownerUserId: 2, ownerName: "Blair" }], new Map(), 1);
    expect(foreign.owned.has(key)).toBe(false);
    expect(foreign.locks[0]).toMatchObject({ ownerName: "Blair", owned: false });
  });

  it("deduplicates repeated server rows before counting owned locks", () => {
    const lock: DashboardEditLock = {
      lockId: "lock-1",
      resourceType: "page",
      resourceDocumentId: "page-1",
      locale: "en",
      regionKey: "page-settings",
      ownerUserId: 1,
      ownerName: "Alex",
      lastSeenAt: "2030-01-01T00:00:00.000Z",
      expiresAt: "2030-01-01T00:01:00.000Z",
    };

    const result = reconcileLockOwnership([lock, { ...lock, lockId: "lock-duplicate" }], new Map(), 1);

    expect(result.locks).toHaveLength(1);
    expect(result.owned.size).toBe(1);
  });
});
