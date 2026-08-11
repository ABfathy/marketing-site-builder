import type { CmsSite } from "@/lib/cms/types";
import type {
  DashboardPageEditor,
  DashboardPageRender,
  DashboardPageSchedule,
  DashboardSeoDraft,
} from "@/lib/dashboard/types";
import type { EditableSection, ValidationIssue } from "@/lib/dashboard/editor-validation";
import type { EditorAction } from "@/lib/dashboard/editor/types";
import type { EditorRegionId } from "@/lib/site/editor-region";
import type { SiteLocale } from "@/lib/site/locale";
import { asSections } from "@/lib/dashboard/editor/section-config";
import { normalizeEditRevision } from "@/lib/dashboard/editor/revisions";

export type EditorFieldUpdate<T> = T | ((current: T) => T)

export function applyEditorFieldUpdate<T>(
  current: T,
  update: EditorFieldUpdate<T>,
): T {
  return typeof update === 'function'
    ? (update as (current: T) => T)(current)
    : update
}

export function areEditorRevisionsCurrent(
  currentPageRevision: number,
  savedPageRevision: number,
  currentSiteRevision: number,
  savedSiteRevision: number,
): boolean {
  return (
    currentPageRevision === savedPageRevision &&
    currentSiteRevision === savedSiteRevision
  )
}

export function shouldPublishSiteShell(
  site: CmsSite | null,
  publishingScheduledPage: boolean,
): boolean {
  return Boolean(site) && !publishingScheduledPage;
}

export type EditorPageData = {
  title: string;
  path: string;
  pageType: string;
  seo: DashboardSeoDraft | null;
  sections: EditableSection[];
};

export type EditorState = EditorPageData & {
  site: CmsSite | null;
  locale: SiteLocale;
  previewData: DashboardPageRender | null;
  schedule: DashboardPageSchedule | null;
  dirty: boolean;
  siteDirty: boolean;
  message: string | null;
  error: string | null;
  validationIssues: ValidationIssue[];
  pendingAction: EditorAction | null;
  pageRevision: number;
  siteRevision: number;
  pageServerRevision: number;
  siteServerRevision: number;
  pageRegionVersions: Record<string, string>;
  siteRegionVersions: Record<string, string>;
  layoutRevision: number;
  selectedIndex: number | null;
  selectedRegion: EditorRegionId | null;
};

export type EditorPageUpdate =
  | Partial<EditorPageData>
  | ((current: EditorPageData) => Partial<EditorPageData>);

export type EditorReducerAction =
  | { type: "PAGE_CHANGED"; update: EditorPageUpdate; structural?: boolean }
  | { type: "PAGE_RESTORED"; data: EditorPageData; dirty: boolean; layoutRevision: number }
  | { type: "SITE_CHANGED"; update: EditorFieldUpdate<CmsSite | null> }
  | {
      type: "SELECTION_CHANGED";
      selectedIndex: number | null;
      selectedRegion: EditorRegionId | null;
    }
  | { type: "SAVE_STARTED"; pendingAction: EditorAction; silent: boolean }
  | {
      type: "SAVE_SUCCEEDED";
      pageRevisionAtStart: number;
      siteRevisionAtStart: number;
      layoutRevisionAtStart?: number;
      nextPageServerRevision?: number;
      nextSiteServerRevision?: number;
      nextPageRegionVersions?: Record<string, string>;
      nextSiteRegionVersions?: Record<string, string>;
      silent: boolean;
      nextPendingAction: EditorAction | null;
    }
  | {
      type: "SAVE_FAILED";
      message: string;
      validationIssues?: ValidationIssue[];
      nextPendingAction: EditorAction | null;
    }
  | { type: "PUBLISH_STARTED" }
  | {
      type: "PUBLISH_SUCCEEDED";
      pageRevisionAtStart: number;
      siteRevisionAtStart: number;
      clearSchedule: boolean;
      message: string;
    }
  | { type: "SCHEDULE_STARTED"; action: "schedule" | "reschedule" }
  | {
      type: "SCHEDULE_SUCCEEDED";
      schedule: DashboardPageSchedule;
      rescheduling: boolean;
      pageRevisionAtStart: number;
      siteRevisionAtStart: number;
      pageServerRevision?: number;
      siteServerRevision?: number;
      message: string;
    }
  | { type: "SCHEDULE_CANCEL_STARTED" }
  | { type: "SCHEDULE_CANCELLED" }
  | { type: "LOCALE_STARTED" }
  | {
      type: "LOCALE_LOADED";
      locale: SiteLocale;
      title: string;
      path: string;
      pageType: string;
      seo: DashboardSeoDraft | null;
      sections: EditableSection[];
      site: CmsSite | null;
      previewData: DashboardPageRender | null;
      schedule: DashboardPageSchedule | null;
      pageServerRevision?: number;
      siteServerRevision?: number;
      pageRegionVersions?: Record<string, string>;
      siteRegionVersions?: Record<string, string>;
    }
  | { type: "LOCALE_READY"; message: string }
  | { type: "OPERATION_FAILED"; message: string; validationIssues?: ValidationIssue[] }
  | { type: "ACTION_FINISHED" }
  | { type: "STATUS_MESSAGE"; message: string }
  | { type: "STATUS_ERROR"; message: string }
  | { type: "STATUS_CLEARED" };

export function createEditorState({
  editor,
  draftRender,
}: {
  editor: DashboardPageEditor;
  draftRender: DashboardPageRender | null;
}): EditorState {
  return {
    title: editor.title,
    path: editor.path,
    pageType: editor.pageType ?? "landing",
    seo: editor.seo ?? null,
    sections: asSections(editor.sections),
    site: editor.site ?? draftRender?.site ?? null,
    locale: editor.locale ?? "en",
    previewData: draftRender,
    schedule: editor.schedule ?? null,
    dirty: false,
    siteDirty: false,
    message: null,
    error: null,
    validationIssues: [],
    pendingAction: null,
    pageRevision: 0,
    siteRevision: 0,
    pageServerRevision: normalizeEditRevision(editor.editRevision),
    siteServerRevision: normalizeEditRevision(editor.site?.editRevision ?? draftRender?.site?.editRevision),
    pageRegionVersions: { ...(editor.regionVersions ?? {}) },
    siteRegionVersions: { ...(editor.site?.editRegionVersions ?? draftRender?.site?.editRegionVersions ?? {}) },
    layoutRevision: 0,
    selectedIndex: null,
    selectedRegion: null,
  };
}

function editorPageData(state: EditorState): EditorPageData {
  return {
    title: state.title,
    path: state.path,
    pageType: state.pageType,
    seo: state.seo,
    sections: state.sections,
  };
}

function withCurrentRevisionMessage(
  state: EditorState,
  pageRevisionAtStart: number,
  siteRevisionAtStart: number,
  message: string,
) {
  return areEditorRevisionsCurrent(
    state.pageRevision,
    pageRevisionAtStart,
    state.siteRevision,
    siteRevisionAtStart,
  )
    ? message
    : `${message} Newer changes are still unsaved. Save again.`;
}

export function editorReducer(
  state: EditorState,
  action: EditorReducerAction,
): EditorState {
  switch (action.type) {
    case "PAGE_CHANGED": {
      const update = typeof action.update === "function"
        ? action.update(editorPageData(state))
        : action.update;
      return {
        ...state,
        ...update,
        dirty: true,
        pageRevision: state.pageRevision + 1,
        layoutRevision: action.structural ? state.layoutRevision + 1 : state.layoutRevision,
        message: null,
        validationIssues: [],
      };
    }
    case "PAGE_RESTORED":
      return {
        ...state,
        ...action.data,
        dirty: action.dirty,
        pageRevision: state.pageRevision + 1,
        layoutRevision: action.layoutRevision,
        message: null,
        validationIssues: [],
      };
    case "SITE_CHANGED": {
      const site = applyEditorFieldUpdate(state.site, action.update);
      return {
        ...state,
        site,
        siteDirty: true,
        siteRevision: state.siteRevision + 1,
        message: null,
        validationIssues: [],
      };
    }
    case "SELECTION_CHANGED":
      return {
        ...state,
        selectedIndex: action.selectedIndex,
        selectedRegion: action.selectedRegion,
      };
    case "SAVE_STARTED":
      return {
        ...state,
        pendingAction: action.pendingAction,
        error: null,
        message: action.silent ? state.message : null,
      };
    case "SAVE_SUCCEEDED": {
      const pageRevisionIsCurrent = state.pageRevision === action.pageRevisionAtStart;
      const siteRevisionIsCurrent = state.siteRevision === action.siteRevisionAtStart;
      const revisionsAreCurrent = areEditorRevisionsCurrent(
        state.pageRevision,
        action.pageRevisionAtStart,
        state.siteRevision,
        action.siteRevisionAtStart,
      );
      return {
        ...state,
        pageServerRevision: action.nextPageServerRevision ?? state.pageServerRevision,
        siteServerRevision: action.nextSiteServerRevision ?? state.siteServerRevision,
        pageRegionVersions: action.nextPageRegionVersions
          ? { ...action.nextPageRegionVersions }
          : state.pageRegionVersions,
        siteRegionVersions: action.nextSiteRegionVersions
          ? { ...action.nextSiteRegionVersions }
          : state.siteRegionVersions,
        dirty: pageRevisionIsCurrent ? false : state.dirty,
        siteDirty: siteRevisionIsCurrent ? false : state.siteDirty,
        message: revisionsAreCurrent
          ? (action.silent ? state.message : "Draft saved.")
          : "Newer changes are still unsaved. Save again.",
        pendingAction: action.nextPendingAction,
      };
    }
    case "SAVE_FAILED":
      return {
        ...state,
        error: action.message,
        validationIssues: action.validationIssues ?? state.validationIssues,
        pendingAction: action.nextPendingAction,
      };
    case "PUBLISH_STARTED":
      return {
        ...state,
        pendingAction: "publish",
        error: null,
        message: null,
      };
    case "PUBLISH_SUCCEEDED":
      return {
        ...state,
        schedule: action.clearSchedule ? null : state.schedule,
        message: withCurrentRevisionMessage(
          state,
          action.pageRevisionAtStart,
          action.siteRevisionAtStart,
          action.message,
        ),
        pendingAction: null,
      };
    case "SCHEDULE_STARTED":
      return {
        ...state,
        pendingAction: action.action,
        error: null,
        message: null,
      };
    case "SCHEDULE_SUCCEEDED": {
      const pageRevisionIsCurrent = state.pageRevision === action.pageRevisionAtStart;
      return {
        ...state,
        schedule: action.schedule,
        pageServerRevision: action.pageServerRevision ?? state.pageServerRevision,
        siteServerRevision: action.siteServerRevision ?? state.siteServerRevision,
        dirty: !action.rescheduling && pageRevisionIsCurrent ? false : state.dirty,
        message: withCurrentRevisionMessage(
          state,
          action.pageRevisionAtStart,
          action.siteRevisionAtStart,
          action.message,
        ),
        pendingAction: null,
      };
    }
    case "SCHEDULE_CANCEL_STARTED":
      return {
        ...state,
        pendingAction: "cancel-schedule",
        error: null,
        message: null,
      };
    case "SCHEDULE_CANCELLED":
      return {
        ...state,
        schedule: null,
        message: "Scheduled publication cancelled. You can edit this page again.",
        pendingAction: null,
      };
    case "LOCALE_STARTED":
      return {
        ...state,
        pendingAction: "locale",
        error: null,
        message: null,
      };
    case "LOCALE_LOADED":
      return {
        ...state,
        locale: action.locale,
        title: action.title,
        path: action.path,
        pageType: action.pageType,
        seo: action.seo,
        sections: action.sections,
        site: action.site,
        previewData: action.previewData,
        schedule: action.schedule,
        pageServerRevision: action.pageServerRevision ?? state.pageServerRevision,
        siteServerRevision: action.siteServerRevision ?? state.siteServerRevision,
        pageRegionVersions: action.pageRegionVersions
          ? { ...action.pageRegionVersions }
          : state.pageRegionVersions,
        siteRegionVersions: action.siteRegionVersions
          ? { ...action.siteRegionVersions }
          : { ...(action.site?.editRegionVersions ?? {}) },
        dirty: false,
        siteDirty: false,
        message: null,
        error: null,
        validationIssues: [],
        selectedIndex: null,
        selectedRegion: null,
      };
    case "LOCALE_READY":
      return {
        ...state,
        message: action.message,
        pendingAction: null,
      };
    case "OPERATION_FAILED":
      return {
        ...state,
        error: action.message,
        validationIssues: action.validationIssues ?? state.validationIssues,
        pendingAction: null,
      };
    case "ACTION_FINISHED":
      return { ...state, pendingAction: null };
    case "STATUS_MESSAGE":
      return { ...state, message: action.message };
    case "STATUS_ERROR":
      return { ...state, error: action.message };
    case "STATUS_CLEARED":
      return { ...state, message: null, error: null };
  }
}
