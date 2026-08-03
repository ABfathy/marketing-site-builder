import type { EditableSection } from "./editor-validation";

const RELATION_ARRAY_FIELDS = ["articles", "events", "people"] as const;
const RELATION_SINGLE_FIELDS = ["featuredArticle", "category"] as const;

function unwrapRelation(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const record = value as Record<string, unknown>;
  if (Object.prototype.hasOwnProperty.call(record, "data")) return unwrapRelation(record.data);
  if (record.attributes && typeof record.attributes === "object") {
    return { ...(record.attributes as Record<string, unknown>), id: record.id, documentId: record.documentId };
  }
  return value;
}

function relationReference(value: unknown, path: string): string | number | null {
  if (value == null) return null;
  if (typeof value === "string" || typeof value === "number") return value;
  const record = unwrapRelation(value);
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    throw new Error(`${path} must contain a relation ID.`);
  }
  const relation = record as Record<string, unknown>;
  const reference = relation.documentId ?? relation.id;
  if (typeof reference !== "string" && typeof reference !== "number") {
    throw new Error(`${path} must contain a relation ID.`);
  }
  return reference;
}

function normalizeRelationArray(value: unknown, path: string): Array<string | number> {
  if (!Array.isArray(value)) throw new Error(`${path} must be an array of relation IDs.`);
  return value.map((entry, index) => {
    const reference = relationReference(entry, `${path}[${index}]`);
    if (reference == null) throw new Error(`${path}[${index}] must contain a relation ID.`);
    return reference;
  });
}

export function normalizeSectionsForSave(sections: EditableSection[]): EditableSection[] {
  return sections.map((section, sectionIndex) => {
    const normalized: EditableSection = { ...section };

    for (const field of RELATION_ARRAY_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(section, field)) {
        normalized[field] = normalizeRelationArray(section[field], `sections[${sectionIndex}].${field}`);
      }
    }

    for (const field of RELATION_SINGLE_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(section, field)) {
        normalized[field] = relationReference(section[field], `sections[${sectionIndex}].${field}`);
      }
    }

    if (Array.isArray(section.slides)) {
      normalized.slides = section.slides.map((slide, slideIndex) => {
        const normalizedSlide = slide && typeof slide === "object" && !Array.isArray(slide)
          ? { ...(slide as Record<string, unknown>) }
          : slide;
        if (!normalizedSlide || typeof normalizedSlide !== "object" || Array.isArray(normalizedSlide)) return normalizedSlide;
        const slideRecord = normalizedSlide as Record<string, unknown>;
        if (Object.prototype.hasOwnProperty.call(slideRecord, "article")) {
          slideRecord.article = relationReference(slideRecord.article, `sections[${sectionIndex}].slides[${slideIndex}].article`);
        }
        return slideRecord;
      });
    }

    return normalized;
  });
}
