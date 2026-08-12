import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { EditorLayersPanel } from "@/components/dashboard/editor/editor-layers-panel";
import { findConflictingEditorLock } from "@/lib/dashboard/editor/locks";
import type { DashboardEditLock } from "@/lib/dashboard/types";

describe("editor layer lock visibility", () => {
  it("disables and labels a section when another user holds the page-layout lease", () => {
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
      owned: false,
    };
    const sections = [{
      __component: "blocks.article-feed" as const,
      sectionId: "section-articles",
      heading: "Articles",
    }];

    const markup = renderToStaticMarkup(createElement(EditorLayersPanel, {
      leftOpen: true,
      sections,
      selectedRegion: null,
      selectedIndex: null,
      onClose: vi.fn(),
      onOpenPageSettings: vi.fn(),
      onSelectSection: vi.fn(),
      onAddSection: vi.fn(),
      onSelectRegion: vi.fn(),
      getLock: (resourceType, regionKey) => findConflictingEditorLock(
        { resourceType, regionKey },
        [layoutLock],
      ),
      layoutLockedByOther: true,
    }));

    expect(markup).toContain('aria-label="Blair is editing Page structure"');
    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Article feed[\s\S]*?<\/button>/);
  });
});
