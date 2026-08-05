import type { CmsSite } from "@/lib/cms/types";
import { getBlockMetadata, isBlockType, type BlockType } from "@/lib/blocks/metadata";
import type { DashboardSeoDraft } from "@/lib/dashboard/types";

export type EditableSection = Record<string, unknown> & { __component: BlockType };

export type ValidationIssue = { path: string; message: string };

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function recordArray(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value) ? value.map(asRecord) : [];
}

function hasMediaReference(value: unknown): boolean {
  const image = asRecord(value);
  return Boolean(image.url || image.id || image.documentId);
}

function requiredField(
  issues: ValidationIssue[],
  path: string,
  label: string,
  value: unknown,
) {
  if (!stringValue(value).trim()) issues.push({ path, message: `${label} is required.` });
}

function validateLink(issues: ValidationIssue[], path: string, label: string, value: unknown) {
  if (value == null) return;
  const link = asRecord(value);
  requiredField(issues, path, `${label} label`, link.label);
  requiredField(issues, path, `${label} URL`, link.href);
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
    requiredField(issues, path, `${label}: ${field}`, section[field]);
  }

  if (section.__component === "blocks.hero") {
    const slides = recordArray(section.slides);
    if (!slides.length) issues.push({ path, message: `${label}: add at least one slide.` });
    slides.forEach((slide, itemIndex) => {
      requiredField(issues, path, `${label}, slide ${itemIndex + 1}: tag`, slide.tag);
      requiredField(issues, path, `${label}, slide ${itemIndex + 1}: title`, slide.title);
      requiredField(issues, path, `${label}, slide ${itemIndex + 1}: description`, slide.description);
      if (!hasMediaReference(slide.image)) issues.push({ path, message: `${label}, slide ${itemIndex + 1}: image is required.` });
      validateLink(issues, path, `${label}, slide ${itemIndex + 1} CTA`, slide.cta);
    });
  }

  for (const media of metadata.media) {
    if (!media.path.includes("*") && media.required && !hasMediaReference(section[media.path])) {
      issues.push({ path, message: `${label}: ${media.path} is required.` });
    }
  }
  for (const linkPath of metadata.links) {
    if (!linkPath.includes("*")) validateLink(issues, path, `${label} ${linkPath}`, section[linkPath]);
  }

  if (section.__component === "blocks.faq-section") {
    recordArray(section.items).forEach((item, itemIndex) => {
      requiredField(issues, path, `${label}, question ${itemIndex + 1}: question`, item.question);
      requiredField(issues, path, `${label}, question ${itemIndex + 1}: answer`, item.answer);
    });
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
  if (!["home", "landing", "listing", "about", "contact"].includes(input.pageType)) {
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
