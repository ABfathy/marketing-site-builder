import { describe, expect, it } from "vitest";
import { reconcileSavedPageVersions } from "@/lib/dashboard/editor/region-versions";

const loaded = {
  "page-settings": "settings-1",
  "page-layout": "layout-1",
  "page-section:hero": "hero-1",
  "page-section:faq": "faq-1",
};

describe("saved Page region versions", () => {
  it("adopts the new layout version after saving one section", () => {
    const server = { ...loaded, "page-layout": "layout-2", "page-section:hero": "hero-2" };

    expect(reconcileSavedPageVersions({
      contentRevision: 4,
      regionVersions: loaded,
      savedRegionKeys: ["page-section:hero"],
      nextRevision: 5,
      nextRegionVersions: server,
    })).toEqual({ contentRevision: 5, regionVersions: server });
  });

  it("drops the version of a removed section after a structural save", () => {
    const server = {
      "page-settings": "settings-1",
      "page-layout": "layout-2",
      "page-section:hero": "hero-1",
    };

    expect(reconcileSavedPageVersions({
      contentRevision: 4,
      regionVersions: loaded,
      savedRegionKeys: ["page-layout"],
      nextRevision: 5,
      nextRegionVersions: server,
    }).regionVersions).toEqual(server);
  });

  it("stays behind a collaborator's save, including on later saves", () => {
    // Another editor saved the hero as revision 5 before this client's save.
    const first = reconcileSavedPageVersions({
      contentRevision: 4,
      regionVersions: loaded,
      savedRegionKeys: ["page-settings"],
      nextRevision: 6,
      nextRegionVersions: {
        ...loaded,
        "page-settings": "settings-2",
        "page-layout": "layout-2",
        "page-section:hero": "hero-2",
      },
    });
    expect(first).toEqual({
      contentRevision: 4,
      regionVersions: { ...loaded, "page-settings": "settings-2" },
    });

    // The next save is adjacent to revision 6, but the hero is still stale.
    const second = reconcileSavedPageVersions({
      ...first,
      savedRegionKeys: ["page-section:faq"],
      nextRevision: 7,
      nextRegionVersions: {
        "page-settings": "settings-2",
        "page-layout": "layout-3",
        "page-section:hero": "hero-2",
        "page-section:faq": "faq-2",
      },
    });
    expect(second).toEqual({
      contentRevision: 4,
      regionVersions: {
        ...loaded,
        "page-settings": "settings-2",
        "page-section:faq": "faq-2",
      },
    });
  });

  it("keeps the known versions when the response has none", () => {
    expect(reconcileSavedPageVersions({
      contentRevision: 4,
      regionVersions: loaded,
      savedRegionKeys: ["page-section:hero"],
      nextRevision: 5,
      nextRegionVersions: undefined,
    })).toEqual({ contentRevision: 4, regionVersions: loaded });
  });
});
