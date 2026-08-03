import type { PageSection } from "@/lib/cms/types";
import type { EditableSection } from "./editor-validation";

const RESOLVED_RELATION_FIELDS = ["articles", "events", "people", "featuredArticle", "category"] as const;

type RecordValue = Record<string, unknown>;

function asRecord(value: unknown): RecordValue {
  return value && typeof value === "object" && !Array.isArray(value) ? value as RecordValue : {};
}

function hasOwn(value: RecordValue, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function isResolvedRelation(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0 && value.some((entry) => isResolvedRelation(entry));
  if (!value || typeof value !== "object") return false;
  const record = asRecord(value);
  return Boolean(record.title || record.name || record.slug || record.documentId || record.id);
}

function findRenderedSection(
  editable: RecordValue,
  index: number,
  renderedSections: PageSection[],
  usedIndexes: Set<number>,
): { section: PageSection; index: number } | null {
  const component = editable.__component;
  const anchorId = typeof editable.anchorId === "string" ? editable.anchorId : "";

  if (anchorId) {
    const anchoredIndex = renderedSections.findIndex((section, sectionIndex) => (
      !usedIndexes.has(sectionIndex)
      && section.__component === component
      && section.anchorId === anchorId
    ));
    if (anchoredIndex >= 0) return { section: renderedSections[anchoredIndex], index: anchoredIndex };
  }

  const samePosition = renderedSections[index];
  if (samePosition && !usedIndexes.has(index) && samePosition.__component === component) {
    return { section: samePosition, index };
  }

  const sameComponentIndex = renderedSections.findIndex((section, sectionIndex) => (
    !usedIndexes.has(sectionIndex) && section.__component === component
  ));
  return sameComponentIndex >= 0
    ? { section: renderedSections[sameComponentIndex], index: sameComponentIndex }
    : null;
}

/**
 * Keep editor changes live while retaining the populated relations from the
 * dashboard render response. Editor payloads can contain only relation IDs,
 * but block renderers need the resolved article/event/person records.
 */
export function mergePreviewSections(
  editableSections: EditableSection[],
  renderedSections: PageSection[],
): PageSection[] {
  const usedIndexes = new Set<number>();

  return editableSections.map((editableSection, index) => {
    const editable = asRecord(editableSection);
    const match = findRenderedSection(editable, index, renderedSections, usedIndexes);
    if (!match) return editableSection as PageSection;

    usedIndexes.add(match.index);
    const rendered = asRecord(match.section);
    const merged: RecordValue = { ...rendered, ...editable };

    for (const field of RESOLVED_RELATION_FIELDS) {
      if (hasOwn(rendered, field) && isResolvedRelation(rendered[field])) {
        merged[field] = rendered[field];
      }
    }

    const editableSlides = Array.isArray(editable.slides) ? editable.slides : null;
    const renderedSlides = Array.isArray(rendered.slides) ? rendered.slides : null;
    if (editableSlides && renderedSlides) {
      merged.slides = editableSlides.map((slide, slideIndex) => {
        const editableSlide = asRecord(slide);
        const renderedSlide = asRecord(renderedSlides[slideIndex]);
        const nextSlide: RecordValue = { ...renderedSlide, ...editableSlide };
        if (hasOwn(renderedSlide, "article") && isResolvedRelation(renderedSlide.article)) {
          nextSlide.article = renderedSlide.article;
        }
        return nextSlide;
      });
    }

    return merged as PageSection;
  });
}
