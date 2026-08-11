import "server-only";

import { validateEditorDraft } from "@/lib/dashboard/editor-validation";
import type { DashboardAiAuthorizedContext } from "@/lib/dashboard/ai/context.server";
import type {
  DashboardAiEditPageChatRequest,
  DashboardAiReadToolCall,
} from "@/lib/dashboard/ai/types";
import type { DashboardMediaAsset } from "@/lib/dashboard/types";

type ToolRuntimeContext = {
  input: DashboardAiEditPageChatRequest;
  context: DashboardAiAuthorizedContext;
};

type AuditCategory = "content" | "seo" | "accessibility";
type AuditIssue = {
  category: AuditCategory;
  severity: "error" | "warning";
  location: string;
  message: string;
};

const MAX_TOOL_TEXT = 160;
const MAX_AUDIT_ISSUES = 24;

function asText(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim() || value.length > MAX_TOOL_TEXT) {
    throw new Error(`${label} is invalid.`);
  }
  return value.trim();
}

function asOptionalText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function mediaOrientation(asset: DashboardMediaAsset): "landscape" | "portrait" | "square" | "unknown" {
  const width = asset.width ?? 0;
  const height = asset.height ?? 0;
  if (!width || !height) return "unknown";
  if (Math.abs(width - height) / Math.max(width, height) < 0.08) return "square";
  return width > height ? "landscape" : "portrait";
}

function searchSiteMedia(args: Record<string, unknown>, mediaAssets: DashboardMediaAsset[]) {
  const query = asText(args.query, "Media search query");
  const requestedOrientation = args.orientation === "landscape"
    || args.orientation === "portrait"
    || args.orientation === "square"
    ? args.orientation
    : "any";
  const tokens = query.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter((token) => token.length > 1);
  const ranked = mediaAssets.flatMap((asset) => {
    const orientation = mediaOrientation(asset);
    if (requestedOrientation !== "any" && orientation !== requestedOrientation) return [];
    const name = asset.name?.toLocaleLowerCase() ?? "";
    const haystack = [asset.name, asset.alternativeText, asset.caption].filter(Boolean).join(" ").toLocaleLowerCase();
    const matchedTokens = tokens.filter((token) => haystack.includes(token));
    const score = matchedTokens.length * 4
      + tokens.filter((token) => name.includes(token)).length * 2
      + (requestedOrientation !== "any" && orientation === requestedOrientation ? 2 : 0);
    return [{ asset, orientation, score }];
  }).sort((left, right) => right.score - left.score
    || (left.asset.name ?? "").localeCompare(right.asset.name ?? ""));
  const exactMatches = ranked.filter((entry) => entry.score > 0);
  const matches = (exactMatches.length ? exactMatches : ranked).slice(0, 8).map(({ asset, orientation }) => ({
    id: asset.id,
    documentId: asset.documentId,
    name: asset.name,
    alternativeText: asset.alternativeText,
    caption: asset.caption,
    width: asset.width,
    height: asset.height,
    orientation,
  }));
  return {
    query,
    requestedOrientation,
    matchCount: matches.length,
    exactTextMatch: exactMatches.length > 0,
    matches,
  };
}

function collectMissingAltText(value: unknown, path: string, issues: AuditIssue[], seen: Set<string>, depth = 0) {
  if (depth > 8 || value == null) return;
  if (Array.isArray(value)) {
    value.forEach((entry, index) => collectMissingAltText(entry, `${path}[${index}]`, issues, seen, depth + 1));
    return;
  }
  if (typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  const mediaKey = String(record.documentId ?? record.id ?? record.url ?? "");
  const looksLikeMedia = Boolean(record.url
    || (mediaKey && ("width" in record || "height" in record || "alternativeText" in record)));
  if (looksLikeMedia && !seen.has(mediaKey)) {
    seen.add(mediaKey);
    if (!asOptionalText(record.alternativeText)) {
      issues.push({
        category: "accessibility",
        severity: "warning",
        location: path,
        message: `Image${asOptionalText(record.name) ? ` “${record.name}”` : ""} is missing alternative text.`,
      });
    }
  }
  for (const [key, entry] of Object.entries(record)) {
    if (key !== "formats") collectMissingAltText(entry, `${path}.${key}`, issues, seen, depth + 1);
  }
}

function auditPage(args: Record<string, unknown>, input: DashboardAiEditPageChatRequest, context: DashboardAiAuthorizedContext) {
  const focus = args.focus === "content" || args.focus === "seo" || args.focus === "accessibility"
    ? args.focus
    : "all";
  const issues: AuditIssue[] = validateEditorDraft({
    title: input.snapshot.title,
    path: input.snapshot.path,
    pageType: input.snapshot.pageType,
    seo: input.snapshot.seo,
    sections: input.snapshot.sections,
    site: context.editor.site ?? null,
  }).map((issue) => ({
    category: issue.path.includes("meta-") ? "seo" as const : "content" as const,
    severity: "error" as const,
    location: issue.path,
    message: issue.message,
  }));

  if (!input.snapshot.seo) {
    issues.push({ category: "seo", severity: "warning", location: "page-settings", message: "The Page has no SEO metadata." });
  } else {
    const titleLength = input.snapshot.seo.metaTitle?.trim().length ?? 0;
    const descriptionLength = input.snapshot.seo.metaDescription?.trim().length ?? 0;
    if (titleLength > 60) issues.push({ category: "seo", severity: "warning", location: "seo.metaTitle", message: `SEO title is ${titleLength} characters; review it for search-result truncation.` });
    if (descriptionLength > 160) issues.push({ category: "seo", severity: "warning", location: "seo.metaDescription", message: `SEO description is ${descriptionLength} characters; review it for search-result truncation.` });
  }
  if (!input.snapshot.sections.length) {
    issues.push({ category: "content", severity: "warning", location: "page", message: "The Page has no content sections." });
  }
  if (input.snapshot.title.trim().length > 80) {
    issues.push({ category: "content", severity: "warning", location: "page.title", message: "The internal Page title is unusually long." });
  }
  collectMissingAltText(input.snapshot.sections, "sections", issues, new Set());
  if (input.snapshot.seo?.shareImage) collectMissingAltText(input.snapshot.seo.shareImage, "seo.shareImage", issues, new Set());

  const focusedIssues = focus === "all" ? issues : issues.filter((issue) => issue.category === focus);
  const limitedIssues = focusedIssues.slice(0, MAX_AUDIT_ISSUES);
  return {
    focus,
    checked: focus === "all"
      ? ["required content", "SEO completeness and length", "image alternative text"]
      : [focus],
    summary: {
      errors: limitedIssues.filter((issue) => issue.severity === "error").length,
      warnings: limitedIssues.filter((issue) => issue.severity === "warning").length,
      truncated: focusedIssues.length > limitedIssues.length,
    },
    issues: limitedIssues,
  };
}

export async function executeDashboardAiReadTool(
  call: DashboardAiReadToolCall,
  runtime: ToolRuntimeContext,
): Promise<Record<string, unknown>> {
  if (call.name === "audit_page") return auditPage(call.args, runtime.input, runtime.context);
  if (call.name === "search_site_media") return searchSiteMedia(call.args, runtime.context.mediaAssets);
  throw new Error("Unsupported Miko read tool.");
}
