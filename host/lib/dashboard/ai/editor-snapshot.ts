import type { DashboardAiPageSnapshot } from "@/lib/dashboard/ai/types";
import type { EditorState } from "@/lib/dashboard/editor-state";

type SnapshotState = Pick<
  EditorState,
  | "title"
  | "path"
  | "pageType"
  | "seo"
  | "sections"
  | "pageRevision"
  | "pageServerRevision"
  | "pageRegionVersions"
>;

export function dashboardAiSnapshotFromEditorState(state: SnapshotState): DashboardAiPageSnapshot {
  return {
    title: state.title,
    path: state.path,
    pageType: state.pageType,
    seo: state.seo,
    sections: state.sections,
    pageRevision: state.pageRevision,
    pageServerRevision: state.pageServerRevision,
    pageRegionVersions: state.pageRegionVersions,
  };
}
