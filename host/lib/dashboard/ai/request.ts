import type {
  DashboardAiChatRequest,
  DashboardAiConversationMessage,
  DashboardAiEditPageChatRequest,
  DashboardAiPageSnapshot,
  DashboardAiScope,
} from "@/lib/dashboard/ai/types";
import { isBlockType } from "@/lib/blocks/metadata";
import type { EditableSection } from "@/lib/dashboard/editor-validation";
import type { EditorRegionId } from "@/lib/site/editor-region";
import { isSiteLocale } from "@/lib/site/locale";
import {
  DASHBOARD_AI_MAX_BRIEF_CHARACTERS,
  DASHBOARD_AI_MAX_CONVERSATION_CHARACTERS,
  DASHBOARD_AI_MAX_CONVERSATION_MESSAGE_CHARACTERS,
  DASHBOARD_AI_MAX_CONVERSATION_MESSAGES,
} from "@/lib/dashboard/ai/conversation";

export const DASHBOARD_AI_MAX_REQUEST_BYTES = 128 * 1024;
const CONTENT_COLLECTIONS = new Set(["slides", "articles", "events", "people", "faq-items"]);

export class DashboardAiRequestError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "DashboardAiRequestError";
  }
}

function asObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new DashboardAiRequestError(`${label} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function identifier(value: unknown, label: string): string {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,160}$/.test(value)) {
    throw new DashboardAiRequestError(`${label} is invalid.`);
  }
  return value;
}

function nonNegativeInteger(value: unknown, label: string): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0) {
    throw new DashboardAiRequestError(`${label} is invalid.`);
  }
  return value as number;
}

function regionVersions(value: unknown): Record<string, string> {
  const record = asObject(value, "Page region versions");
  if (Object.keys(record).length > 100) throw new DashboardAiRequestError("Page region versions are too large.");
  const invalid = Object.entries(record).find(([key, entry]) => key.length > 200 || typeof entry !== "string" || entry.length > 200);
  if (invalid) throw new DashboardAiRequestError("Page region versions are invalid.");
  return record as Record<string, string>;
}

function sections(value: unknown): EditableSection[] {
  if (!Array.isArray(value) || value.length > 40) throw new DashboardAiRequestError("Page sections are invalid.");
  return value.map((entry, index) => {
    const section = asObject(entry, `Page section ${index + 1}`);
    if (!isBlockType(section.__component) || typeof section.sectionId !== "string" || !section.sectionId) {
      throw new DashboardAiRequestError(`Page section ${index + 1} is invalid.`);
    }
    return section as EditableSection;
  });
}

function selectedRegion(value: unknown): EditorRegionId | null | undefined {
  if (value === undefined || value === null) return value;
  const region = asObject(value, "Selected region");
  if (region.kind === "page-settings" || region.kind === "site-header" || region.kind === "site-footer") {
    return { kind: region.kind };
  }
  if ((region.kind === "page-section" || region.kind === "content-item") && Number.isSafeInteger(region.sectionIndex) && (region.sectionIndex as number) >= 0) {
    return region.kind === "page-section"
      ? { kind: region.kind, sectionIndex: region.sectionIndex as number }
      : {
          kind: region.kind,
          sectionIndex: region.sectionIndex as number,
          collection: typeof region.collection === "string" && CONTENT_COLLECTIONS.has(region.collection)
            ? region.collection as Extract<EditorRegionId, { kind: "content-item" }>["collection"]
            : (() => { throw new DashboardAiRequestError("Selected content collection is invalid."); })(),
          itemIndex: nonNegativeInteger(region.itemIndex, "Selected item index"),
        };
  }
  throw new DashboardAiRequestError("Selected region is invalid.");
}

function scope(value: unknown): DashboardAiScope {
  if (value === undefined) return "whole_page";
  if (value === "selected_region" || value === "whole_page") return value;
  throw new DashboardAiRequestError("Miko scope is invalid.");
}

function conversation(value: unknown): DashboardAiConversationMessage[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > DASHBOARD_AI_MAX_CONVERSATION_MESSAGES) {
    throw new DashboardAiRequestError("Conversation is too long.");
  }
  let total = 0;
  return value.map((entry, index) => {
    const message = asObject(entry, `Conversation message ${index + 1}`);
    if (message.role !== "user" && message.role !== "assistant") throw new DashboardAiRequestError("Conversation role is invalid.");
    if (typeof message.content !== "string" || !message.content.trim()) throw new DashboardAiRequestError("Conversation message is invalid.");
    total += message.content.length;
    if (message.content.length > DASHBOARD_AI_MAX_CONVERSATION_MESSAGE_CHARACTERS
      || total > DASHBOARD_AI_MAX_CONVERSATION_CHARACTERS) {
      throw new DashboardAiRequestError("Conversation is too long.");
    }
    return { role: message.role, content: message.content.trim() };
  });
}

function snapshot(value: unknown): DashboardAiPageSnapshot {
  const input = asObject(value, "Page snapshot");
  if (typeof input.title !== "string" || typeof input.path !== "string" || typeof input.pageType !== "string") {
    throw new DashboardAiRequestError("Page snapshot settings are invalid.");
  }
  const seo = input.seo === null ? null : asObject(input.seo, "Page SEO") as DashboardAiPageSnapshot["seo"];
  return {
    title: input.title,
    path: input.path,
    pageType: input.pageType,
    seo,
    sections: sections(input.sections),
    pageRevision: nonNegativeInteger(input.pageRevision, "Local Page revision"),
    pageServerRevision: nonNegativeInteger(input.pageServerRevision, "Page revision"),
    pageRegionVersions: regionVersions(input.pageRegionVersions),
  };
}

export function dashboardAiOriginAllowed(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const requestUrl = new URL(request.url);
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const expectedHost = forwardedHost || request.headers.get("host") || requestUrl.host;
    const expectedProtocol = forwardedProto ? `${forwardedProto}:` : requestUrl.protocol;
    const originUrl = new URL(origin);
    return originUrl.host === expectedHost && originUrl.protocol === expectedProtocol;
  } catch {
    return false;
  }
}

export async function readDashboardAiChatRequest(request: Request): Promise<DashboardAiChatRequest> {
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > DASHBOARD_AI_MAX_REQUEST_BYTES) {
    throw new DashboardAiRequestError("AI request is too large.", 413);
  }
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > DASHBOARD_AI_MAX_REQUEST_BYTES) {
    throw new DashboardAiRequestError("AI request is too large.", 413);
  }
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new DashboardAiRequestError("AI request must be valid JSON.");
  }
  const input = asObject(value, "AI request");
  if (typeof input.message !== "string" || !input.message.trim() || input.message.length > DASHBOARD_AI_MAX_BRIEF_CHARACTERS) {
    throw new DashboardAiRequestError(`Brief is required and must be ${DASHBOARD_AI_MAX_BRIEF_CHARACTERS.toLocaleString()} characters or fewer.`);
  }
  const target = asObject(input.target, "AI target");
  if (typeof target.locale !== "string" || !isSiteLocale(target.locale)) {
    throw new DashboardAiRequestError("AI target locale is invalid.");
  }
  const common = {
    message: input.message.trim(),
    conversation: conversation(input.conversation),
  };
  if (input.intent !== undefined && input.intent !== "edit_page") {
    throw new DashboardAiRequestError("This Miko action is no longer supported.");
  }
  const parsedRegion = selectedRegion(input.selectedRegion);
  const parsedScope = scope(input.scope);
  if (parsedScope === "selected_region"
    && (!parsedRegion || parsedRegion.kind === "site-header" || parsedRegion.kind === "site-footer")) {
    throw new DashboardAiRequestError("Choose an editable Page region before using selection scope.");
  }
  return {
    ...common,
    intent: "edit_page",
    target: {
      organizationSlug: identifier(target.organizationSlug, "Organization"),
      siteSlug: identifier(target.siteSlug, "Site"),
      pageDocumentId: identifier(target.pageDocumentId, "Page"),
      locale: target.locale,
    },
    snapshot: snapshot(input.snapshot),
    selectedRegion: parsedRegion,
    scope: parsedScope,
  } satisfies DashboardAiEditPageChatRequest;
}
