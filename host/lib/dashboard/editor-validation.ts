import type { CmsSite } from "@/lib/cms/types";
import { getBlockMetadata, isBlockType, type BlockType } from "@/lib/blocks/metadata";
import type { DashboardSeoDraft } from "@/lib/dashboard/types";
import { getSchemaFieldValues } from "@/lib/dashboard/editor/options";
import { getPathMatches, type PathMatch } from "./relation-path";

export type EditableSection = Record<string, unknown> & { __component: BlockType; sectionId?: string };

export type ValidationIssue = { path: string; message: string };

const PAGE_TYPES = new Set(getSchemaFieldValues("api::page.page", "pageType"));

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function recordArray(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value) ? value.map(asRecord) : [];
}

function hasMediaReference(value: unknown): boolean {
  const image = asRecord(value);
  const data = asRecord(image.data);
  return Boolean(image.url || image.id || image.documentId || data.url || data.id || data.documentId);
}

export function isRequiredValuePresent(value: unknown): boolean {
  // Empty strings and arrays are missing; zero and both boolean values are
  // valid CMS values. Relation/media envelopes are present when their data is.
  if (value == null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") {
    const record = asRecord(value);
    if (Object.prototype.hasOwnProperty.call(record, "data")) return isRequiredValuePresent(record.data);
    return Object.keys(record).length > 0;
  }
  return true;
}

function requiredField(
  issues: ValidationIssue[],
  path: string,
  label: string,
  value: unknown,
) {
  if (!isRequiredValuePresent(value)) issues.push({ path, message: `${label} is required.` });
}

function validateLink(issues: ValidationIssue[], path: string, label: string, value: unknown) {
  if (value == null) return;
  const link = asRecord(value);
  requiredField(issues, path, `${label} label`, link.label);
  requiredField(issues, path, `${label} URL`, link.href);
}

function metadataMatches(value: unknown, metadataPath: string): PathMatch[] {
  const matches = getPathMatches(value, metadataPath, { includeMissingLeaf: metadataPath.includes("*") });
  if (matches.length || metadataPath.includes("*")) return matches;
  return [{ value: undefined, segments: metadataPath.split("."), path: metadataPath }];
}

function singularize(value: string): string {
  if (value === "slides") return "slide";
  if (value === "items") return "item";
  if (value.endsWith("ies")) return `${value.slice(0, -3)}y`;
  return value.endsWith("s") ? value.slice(0, -1) : value;
}

function metadataFieldLabel(label: string, match: PathMatch): string {
  const field = [...match.segments].reverse().find((segment): segment is string => typeof segment === "string") ?? match.path;
  const index = match.segments.findIndex((segment) => typeof segment === "number");
  const collection = index > 0 ? match.segments[index - 1] : undefined;
  if (index > 0 && typeof collection === "string") {
    return `${label}, ${singularize(collection)} ${(match.segments[index] as number) + 1}: ${field}`;
  }
  return `${label}: ${field}`;
}

function metadataLinkLabel(label: string, match: PathMatch): string {
  const field = [...match.segments].reverse().find((segment): segment is string => typeof segment === "string") ?? match.path;
  const index = match.segments.findIndex((segment) => typeof segment === "number");
  const collection = index > 0 ? match.segments[index - 1] : undefined;
  if (index > 0 && typeof collection === "string") {
    return `${label}, ${singularize(collection)} ${(match.segments[index] as number) + 1} ${field}`;
  }
  return `${label} ${field}`;
}

function validateSection(issues: ValidationIssue[], section: EditableSection, sectionIndex: number) {
  const path = `section-${sectionIndex}`;
  const metadata = getBlockMetadata(section.__component);
  const label = metadata?.label ?? "Section";
  if (!metadata) {
    issues.push({ path, message: `Unsupported content block: ${section.__component}.` });
    return;
  }
  for (const field of metadata.required) {
    for (const match of metadataMatches(section, field)) {
      requiredField(issues, path, metadataFieldLabel(label, match), match.value);
    }
  }

  if (section.__component === "blocks.hero") {
    const slides = recordArray(section.slides);
    if (!slides.length) issues.push({ path, message: `${label}: add at least one slide.` });
  }

  for (const media of metadata.media) {
    if (!media.required) continue;
    for (const match of metadataMatches(section, media.path)) {
      if (!hasMediaReference(match.value)) {
        issues.push({ path, message: `${metadataFieldLabel(label, match)} is required.` });
      }
    }
  }
  for (const linkPath of metadata.links) {
    for (const match of getPathMatches(section, linkPath)) {
      validateLink(issues, path, metadataLinkLabel(label, match), match.value);
    }
  }

}

export function validateEditorDraft(input: {
  title: string;
  path: string;
  pageType: string;
  seo: DashboardSeoDraft | null;
  sections: EditableSection[];
  site: CmsSite | null;
}): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  requiredField(issues, "editor-title", "Page title", input.title);
  if (!input.path.trim() || !input.path.trim().startsWith("/")) {
    issues.push({ path: "editor-path", message: "Page path is required and must start with /." });
  }
  if (!PAGE_TYPES.has(input.pageType)) {
    issues.push({ path: "editor-page-type", message: "Choose a valid page type." });
  }
  if (input.seo) {
    requiredField(issues, "editor-meta-title", "SEO meta title", input.seo.metaTitle);
    requiredField(issues, "editor-meta-description", "SEO meta description", input.seo.metaDescription);
  }

  input.sections.forEach((section, sectionIndex) => {
    if (!isBlockType(section.__component)) {
      issues.push({ path: `section-${sectionIndex}`, message: "Unsupported content block." });
      return;
    }
    validateSection(issues, section, sectionIndex);
  });
  return issues;
}
