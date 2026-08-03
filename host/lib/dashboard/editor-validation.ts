import type { CmsSite } from "@/lib/cms/types";

export type EditableSection = Record<string, unknown> & { __component: string };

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

function sectionLabel(component: string): string {
  return {
    "blocks.hero": "Hero",
    "blocks.article-feed": "Article feed",
    "blocks.event-feed": "Event feed",
    "blocks.people-feed": "People feed",
    "blocks.image-banner": "Image banner",
    "blocks.faq-section": "FAQ section",
    "blocks.newsletter-cta": "Newsletter CTA",
  }[component] ?? "Section";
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
  const label = sectionLabel(section.__component);
  requiredField(issues, path, `${label}: presentation`, section.presentation);

  const requiredByComponent: Record<string, string[]> = {
    "blocks.hero": ["headingTreatment", "imageTreatment", "controlsTreatment", "variant"],
    "blocks.article-feed": ["cardTreatment", "metadataTreatment", "featuredTreatment", "heading", "source", "layout"],
    "blocks.event-feed": ["rowTreatment", "heading", "layout"],
    "blocks.people-feed": ["cardTreatment", "metricTreatment", "heading", "layout"],
    "blocks.image-banner": ["patternTreatment", "badgeTreatment", "heading", "variant", "width"],
    "blocks.faq-section": ["questionTreatment", "indicatorTreatment", "heading"],
    "blocks.newsletter-cta": ["layout", "formTreatment", "quoteTreatment", "heading"],
  };
  for (const field of requiredByComponent[section.__component] ?? []) {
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
    validateLink(issues, path, `${label} primary action`, section.primaryCta);
    validateLink(issues, path, `${label} secondary action`, section.secondaryCta);
  }

  if (section.__component === "blocks.image-banner") {
    if (!hasMediaReference(section.image)) issues.push({ path, message: `${label}: image is required.` });
    validateLink(issues, path, `${label} link`, section.link);
  }

  if (["blocks.article-feed", "blocks.event-feed", "blocks.people-feed"].includes(section.__component)) {
    validateLink(issues, path, `${label} see-all link`, section.seeAllLink);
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
  seo: Record<string, unknown> | null;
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

  input.sections.forEach((section, sectionIndex) => validateSection(issues, section, sectionIndex));
  return issues;
}
