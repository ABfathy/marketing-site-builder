import type { DashboardPageEditor, DashboardSectionDraft, DashboardSeoDraft } from "@/lib/dashboard/types";
import { isBlockType } from "@/lib/blocks/metadata";
import { isSiteLocale } from "@/lib/site/locale";

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function optionalString(value: unknown): boolean {
  return value === undefined || value === null || typeof value === "string";
}

function isSeoDraft(value: unknown): value is DashboardSeoDraft {
  if (value == null) return true;
  const seo = record(value);
  return Boolean(seo && optionalString(seo.metaTitle) && optionalString(seo.metaDescription));
}

function isSectionDraft(value: unknown): value is DashboardSectionDraft {
  const section = record(value);
  return Boolean(section && isBlockType(section.__component));
}

export function isDashboardPageEditor(value: unknown): value is DashboardPageEditor {
  const page = record(value);
  if (!page) return false;
  return (
    typeof page.documentId === "string" &&
    typeof page.currentUserId === "number" &&
    typeof page.title === "string" &&
    typeof page.path === "string" &&
    optionalString(page.pageType) &&
    (page.locale === undefined || (typeof page.locale === "string" && isSiteLocale(page.locale))) &&
    isSeoDraft(page.seo) &&
    Array.isArray(page.sections) &&
    page.sections.every(isSectionDraft)
  );
}
