import { describe, expect, it } from "vitest";
import {
  applyEditorFieldUpdate,
  areEditorRevisionsCurrent,
  createEditorState,
  editorReducer,
  shouldPublishSiteShell,
} from "@/lib/dashboard/editor-state";
import type { DashboardPageSchedule } from "@/lib/dashboard/types";
import { dashboardAiSnapshotFromEditorState } from "@/lib/dashboard/ai/editor-snapshot";
import { dashboardAiSnapshotFingerprint } from "@/lib/dashboard/ai/fingerprint";

function createInitialEditorState() {
  return createEditorState({
    editor: {
      documentId: "page-1",
      currentUserId: 1,
      title: "Home",
      path: "/",
      pageType: "home",
      locale: "en",
      sections: [{ __component: "blocks.image-banner", heading: "Welcome" }],
      schedule: null,
    },
    draftRender: null,
  });
}

describe("dashboard editor state updates", () => {
  it("starts with an empty inspector selection", () => {
    const initial = createInitialEditorState();

    expect(initial.selectedRegion).toBeNull();
    expect(initial.selectedIndex).toBeNull();
  });

  it("preserves sibling fields across queued object updates", () => {
    const initial = { metaTitle: "Old title", metaDescription: "Old description" };
    const withTitle = applyEditorFieldUpdate(initial, (current) => ({
      ...current,
      metaTitle: "New title",
    }));
    const withDescription = applyEditorFieldUpdate(withTitle, (current) => ({
      ...current,
      metaDescription: "New description",
    }));

    expect(withDescription).toEqual({
      metaTitle: "New title",
      metaDescription: "New description",
    });
  });

  it.each([
    { field: "label", value: "Read more" },
    { field: "href", value: "/stories" },
    { field: "body", value: "A considered note." },
  ])("applies a nested $field update to the latest record", ({ field, value }) => {
    const initial = { label: "Old label", href: "/old", body: "Old body" };
    const updated = applyEditorFieldUpdate(initial, (current) => ({
      ...current,
      [field]: value,
    }));

    expect(updated).toEqual({
      ...initial,
      [field]: value,
    });
  });

  it("continues only when page and site revisions still match the save", () => {
    expect(areEditorRevisionsCurrent(4, 4, 2, 2)).toBe(true);
    expect(areEditorRevisionsCurrent(5, 4, 2, 2)).toBe(false);
    expect(areEditorRevisionsCurrent(4, 4, 3, 2)).toBe(false);
  });

  it("marks page changes independently from site-shell changes", () => {
    const initial = createInitialEditorState();
    const pageChanged = editorReducer(initial, {
      type: "PAGE_CHANGED",
      update: (page) => ({
        title: `${page.title} · edited`,
        sections: [...page.sections, { __component: "blocks.faq-section" }],
      }),
    });
    const siteChanged = editorReducer(pageChanged, {
      type: "SITE_CHANGED",
      update: (site) => site && { ...site, name: "Updated site" },
    });

    expect(pageChanged.title).toBe("Home · edited");
    expect(pageChanged.sections).toHaveLength(2);
    expect(pageChanged.dirty).toBe(true);
    expect(pageChanged.siteDirty).toBe(false);
    expect(pageChanged.pageRevision).toBe(1);
    expect(pageChanged.siteRevision).toBe(0);
    expect(siteChanged.siteDirty).toBe(true);
    expect(siteChanged.pageRevision).toBe(1);
    expect(siteChanged.siteRevision).toBe(1);
  });

  it("projects unsaved Page title and section edits into the AI snapshot", () => {
    const initial = createInitialEditorState();
    const changed = editorReducer(initial, {
      type: "PAGE_CHANGED",
      update: (page) => ({
        title: "Home · manual title",
        sections: [{ ...page.sections[0], heading: "Manual section heading" }],
      }),
    });

    const snapshot = dashboardAiSnapshotFromEditorState(changed);

    expect(snapshot).toMatchObject({
      title: "Home · manual title",
      pageRevision: 1,
      sections: [{ heading: "Manual section heading" }],
    });
  });

  it("restores an in-memory Page snapshot after a failed AI apply without retaining a structural revision", () => {
    const initial = createInitialEditorState();
    const applied = editorReducer(initial, {
      type: "PAGE_CHANGED",
      structural: true,
      update: (page) => ({
        title: "AI draft",
        sections: [...page.sections, { __component: "blocks.faq-section", sectionId: "section-ai" }],
      }),
    });
    const restored = editorReducer(applied, {
      type: "PAGE_RESTORED",
      data: {
        title: initial.title,
        path: initial.path,
        pageType: initial.pageType,
        seo: initial.seo,
        sections: initial.sections,
      },
      dirty: initial.dirty,
      layoutRevision: initial.layoutRevision,
    });

    expect(restored.title).toBe(initial.title);
    expect(restored.sections).toEqual(initial.sections);
    expect(restored.dirty).toBe(false);
    expect(restored.layoutRevision).toBe(0);
  });

  it("tracks server revisions separately from local dirty revisions", () => {
    const initial = createEditorState({
      editor: {
        documentId: "page-1",
        currentUserId: 1,
        title: "Home",
        path: "/",
        pageType: "home",
        editRevision: 7,
        locale: "en",
        sections: [{ __component: "blocks.image-banner", heading: "Welcome" }],
        site: {
          name: "Signal",
          slug: "signal",
          editRevision: 3,
          navigation: { links: [] },
        },
        schedule: null,
      },
      draftRender: null,
    });
    const changed = editorReducer(initial, { type: "PAGE_CHANGED", update: { title: "Draft" } });
    const saved = editorReducer(changed, {
      type: "SAVE_SUCCEEDED",
      pageRevisionAtStart: 1,
      siteRevisionAtStart: 0,
      nextPageServerRevision: 8,
      nextSiteServerRevision: 3,
      silent: false,
      nextPendingAction: null,
    });

    expect(initial.pageServerRevision).toBe(7);
    expect(initial.siteServerRevision).toBe(3);
    expect(saved.pageServerRevision).toBe(8);
    expect(saved.siteServerRevision).toBe(3);
    expect(saved.dirty).toBe(false);
  });

  it("captures post-save revision metadata for conflict-safe AI undo", () => {
    const initial = createInitialEditorState();
    const changed = editorReducer(initial, { type: "PAGE_CHANGED", update: { title: "AI draft" } });
    const saved = editorReducer(changed, {
      type: "SAVE_SUCCEEDED",
      pageRevisionAtStart: changed.pageRevision,
      siteRevisionAtStart: changed.siteRevision,
      nextPageServerRevision: 1,
      nextPageRegionVersions: { "page-settings": "saved-v1" },
      silent: false,
      nextPendingAction: null,
    });

    const undoAfter = dashboardAiSnapshotFromEditorState(saved);
    const current = dashboardAiSnapshotFromEditorState(saved);
    expect(dashboardAiSnapshotFingerprint(current)).toBe(dashboardAiSnapshotFingerprint(undoAfter));
    expect(undoAfter).toMatchObject({ pageRevision: 1, pageServerRevision: 1, pageRegionVersions: { "page-settings": "saved-v1" } });
  });

  it("normalizes missing or invalid server revisions to zero", () => {
    const initial = createEditorState({
      editor: {
        documentId: "page-1",
        currentUserId: 1,
        title: "Home",
        path: "/",
        pageType: "home",
        editRevision: Number.NaN,
        locale: "en",
        sections: [],
        site: {
          name: "Signal",
          slug: "signal",
          editRevision: Number.NaN,
        },
        schedule: null,
      },
      draftRender: null,
    });

    expect(initial.pageServerRevision).toBe(0);
    expect(initial.siteServerRevision).toBe(0);
  });

  it("clears only revisions that were included in a successful save", () => {
    const initial = createInitialEditorState();
    const started = editorReducer(initial, {
      type: "SAVE_STARTED",
      pendingAction: "save",
      silent: false,
    });
    const changedWhileSaving = editorReducer(started, {
      type: "PAGE_CHANGED",
      update: { title: "Changed while saving" },
    });
    const finished = editorReducer(changedWhileSaving, {
      type: "SAVE_SUCCEEDED",
      pageRevisionAtStart: 0,
      siteRevisionAtStart: 0,
      silent: false,
      nextPendingAction: null,
    });

    expect(finished.title).toBe("Changed while saving");
    expect(finished.dirty).toBe(true);
    expect(finished.message).toBe("Newer changes are still unsaved. Save again.");
    expect(finished.pendingAction).toBeNull();
  });

  it("keeps a parent publish action pending through a silent save", () => {
    const initial = createInitialEditorState();
    const saving = editorReducer(initial, {
      type: "SAVE_STARTED",
      pendingAction: "publish",
      silent: true,
    });
    const saved = editorReducer(saving, {
      type: "SAVE_SUCCEEDED",
      pageRevisionAtStart: 0,
      siteRevisionAtStart: 0,
      silent: true,
      nextPendingAction: "publish",
    });
    const failed = editorReducer(saved, {
      type: "SAVE_FAILED",
      message: "Fix the required fields before saving.",
      validationIssues: [{ path: "editor-title", message: "Page title is required." }],
      nextPendingAction: "publish",
    });

    expect(saved.dirty).toBe(false);
    expect(saved.message).toBeNull();
    expect(saved.pendingAction).toBe("publish");
    expect(failed.error).toBe("Fix the required fields before saving.");
    expect(failed.validationIssues).toHaveLength(1);
    expect(failed.pendingAction).toBe("publish");
  });

  it("publishes the loaded site draft after a separate save", () => {
    const initial = createInitialEditorState();
    const site = {
      name: "Signal",
      slug: "signal",
      navigation: { links: [] },
    };
    const changed = editorReducer(initial, {
      type: "SITE_CHANGED",
      update: site,
    });
    const saved = editorReducer(changed, {
      type: "SAVE_SUCCEEDED",
      pageRevisionAtStart: 0,
      siteRevisionAtStart: 1,
      silent: false,
      nextPendingAction: null,
    });

    expect(saved.siteDirty).toBe(false);
    expect(shouldPublishSiteShell(saved.site, false)).toBe(true);
    expect(shouldPublishSiteShell(saved.site, true)).toBe(false);
  });

  it("loads a locale as one editor transition and clears its selection", () => {
    const initial = createInitialEditorState();
    const selected = editorReducer(initial, {
      type: "SELECTION_CHANGED",
      selectedIndex: 0,
      selectedRegion: { kind: "page-section", sectionIndex: 0 },
    });
    const loaded = editorReducer(selected, {
      type: "LOCALE_LOADED",
      locale: "ar",
      title: "الرئيسية",
      path: "/",
      pageType: "home",
      seo: null,
      sections: [{ __component: "blocks.image-banner", heading: "أهلاً" }],
      site: null,
      previewData: null,
      schedule: null,
    });

    expect(loaded.locale).toBe("ar");
    expect(loaded.title).toBe("الرئيسية");
    expect(loaded.sections[0]?.heading).toBe("أهلاً");
    expect(loaded.dirty).toBe(false);
    expect(loaded.selectedIndex).toBeNull();
    expect(loaded.selectedRegion).toBeNull();
  });

  it("finishes scheduling and publishing without losing newer dirty edits", () => {
    const schedule: DashboardPageSchedule = {
      documentId: "schedule-1",
      pageDocumentId: "page-1",
      pagePath: "/",
      locale: "en",
      scheduledAt: "2030-01-01T12:00:00.000Z",
      timezone: "UTC",
      status: "scheduled",
      attempts: 0,
    };
    const initial = createInitialEditorState();
    const scheduled = editorReducer(
      editorReducer(initial, { type: "PAGE_CHANGED", update: { title: "Draft" } }),
      { type: "SCHEDULE_STARTED", action: "schedule" },
    );
    const scheduleFinished = editorReducer(scheduled, {
      type: "SCHEDULE_SUCCEEDED",
      schedule,
      rescheduling: false,
      pageRevisionAtStart: 1,
      siteRevisionAtStart: 0,
      message: "Page snapshot scheduled.",
    });
    const changedAfterSchedule = editorReducer(scheduleFinished, {
      type: "PAGE_CHANGED",
      update: { title: "Newer draft" },
    });
    const published = editorReducer(
      editorReducer(changedAfterSchedule, { type: "PUBLISH_STARTED" }),
      {
        type: "PUBLISH_SUCCEEDED",
        pageRevisionAtStart: 1,
        siteRevisionAtStart: 0,
        clearSchedule: true,
        message: "Draft published.",
      },
    );

    expect(scheduleFinished.schedule).toEqual(schedule);
    expect(scheduleFinished.dirty).toBe(false);
    expect(scheduleFinished.message).toBe("Page snapshot scheduled.");
    expect(published.schedule).toBeNull();
    expect(published.message).toBe("Draft published. Newer changes are still unsaved. Save again.");
    expect(published.dirty).toBe(true);
  });
});
