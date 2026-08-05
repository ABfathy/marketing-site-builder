import type { PageSection } from "@/lib/cms/types";
import { getBlockMetadata } from "@/lib/blocks/metadata";
import type { EditableSection } from "./editor-validation";
import { getPathValue, getPathMatches, setPathValue, type RelationPathMetadata } from "./relation-path";

type RecordValue = Record<string, unknown>;

function asRecord(value: unknown): RecordValue {
  return value && typeof value === "object" && !Array.isArray(value) ? value as RecordValue : {};
}

function isResolvedRelation(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0 && value.some((entry) => isResolvedRelation(entry));
  if (!value || typeof value !== "object") return false;
  return Object.keys(value).length > 0;
}

export function preserveResolvedRelations<T extends Record<string, unknown>>(
  merged: T,
  editable: unknown,
  rendered: unknown,
  relations: readonly RelationPathMetadata[],
): T {
  let next: T = { ...merged };

  for (const relation of relations) {
    for (const match of getPathMatches(editable, relation.path)) {
      const resolved = getPathValue(rendered, match.segments);
      if (isResolvedRelation(resolved)) {
        next = setPathValue(next, match.segments, resolved);
      }
    }
  }

  return next;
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
    const metadata = getBlockMetadata(editable.__component);
    const merged = preserveResolvedRelations(
      { ...rendered, ...editable },
      editable,
      rendered,
      metadata?.relations ?? [],
    );

    return merged as PageSection;
  });
}
