import type { DashboardSeoDraft } from "@/lib/dashboard/types";
import type { EditableSection } from "@/lib/dashboard/editor-validation";
import type { EditorRegionId } from "@/lib/site/editor-region";
import type { SiteLocale } from "@/lib/site/locale";

export type DashboardAiConversationMessage = {
  role: "user" | "assistant";
  content: string;
};

export type DashboardAiScope = "selected_region" | "whole_page";

export type DashboardAiPageSnapshot = {
  title: string;
  path: string;
  pageType: string;
  seo: DashboardSeoDraft | null;
  sections: EditableSection[];
  pageRevision: number;
  pageServerRevision: number;
  pageRegionVersions: Record<string, string>;
};

export type DashboardAiEditPageChatRequest = {
  intent: "edit_page";
  message: string;
  conversation?: DashboardAiConversationMessage[];
  target: {
    organizationSlug: string;
    siteSlug: string;
    pageDocumentId: string;
    locale: SiteLocale;
  };
  snapshot: DashboardAiPageSnapshot;
  selectedRegion?: EditorRegionId | null;
  scope: DashboardAiScope;
};

export type DashboardAiChatRequest = DashboardAiEditPageChatRequest;

export type DashboardAiPageSettingsOperation = {
  kind: "update_page_settings";
  changes: {
    title?: string;
    path?: string;
    pageType?: string;
    seo?: DashboardSeoDraft | null;
  };
};

export type DashboardAiAddSectionOperation = {
  kind: "add_section";
  afterSectionId: string | null;
  section: EditableSection;
};

export type DashboardAiUpdateSectionOperation = {
  kind: "update_section";
  sectionId: string;
  changes: Record<string, unknown>;
};

export type DashboardAiUpdateItemOperation = {
  kind: "update_item";
  sectionId: string;
  field: string;
  itemIndex: number;
  changes: Record<string, unknown>;
};

export type DashboardAiOperation =
  | DashboardAiPageSettingsOperation
  | DashboardAiAddSectionOperation
  | DashboardAiUpdateSectionOperation
  | DashboardAiUpdateItemOperation;

export type DashboardAiWarning = {
  code: "missing_media" | "unsupported_relation" | "review_required";
  message: string;
  blocking: boolean;
  operationIndex?: number;
};

export type DashboardAiProposalBase = {
  pageDocumentId: string;
  locale: SiteLocale;
  editRevision: number;
  localRevision: number;
  snapshotFingerprint: string;
  regionVersions: Record<string, string>;
};

export type DashboardAiProposal = {
  schemaVersion: 1;
  proposalId: string;
  intent: "edit_page";
  summary: string;
  explanation: string;
  base: DashboardAiProposalBase;
  operations: DashboardAiOperation[];
  warnings: DashboardAiWarning[];
};

export type DashboardAiProposalDiff = {
  operationIndex: number;
  label: string;
  before: string;
  after: string;
};

export type DashboardAiModelCandidate = Pick<
  DashboardAiProposal,
  "summary" | "explanation" | "operations" | "warnings"
>;

export type DashboardAiProviderTurn =
  | { kind: "message"; message: string }
  | { kind: "proposal"; candidate: unknown; toolName: DashboardAiMutationToolName };

export type DashboardAiReadToolName = "audit_page" | "search_site_media";
export type DashboardAiMutationToolName = "propose_copy_edit" | "propose_section_edit" | "propose_page_edits";

export type DashboardAiReadToolCall = {
  name: DashboardAiReadToolName;
  args: Record<string, unknown>;
};

export type DashboardAiStreamEvent =
  | { type: "thought_delta"; delta: string }
  | { type: "text_delta"; delta: string }
  | { type: "tool_status"; tool: DashboardAiReadToolName; message: string }
  | { type: "message_complete"; message: string }
  | { type: "proposal"; message: string; proposal: DashboardAiProposal }
  | { type: "error"; message: string }
  | { type: "done" };
