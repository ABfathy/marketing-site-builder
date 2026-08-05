import type { EditableSection } from "./editor-validation";
import { getBlockMetadata } from "@/lib/blocks/metadata";
import { mapPathValues, type RelationPathMetadata } from "./relation-path";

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
  const unwrapped = unwrapRelation(value);
  if (!Array.isArray(unwrapped)) throw new Error(`${path} must be an array of relation IDs.`);
  return unwrapped.map((entry, index) => {
    const reference = relationReference(entry, `${path}[${index}]`);
    if (reference == null) throw new Error(`${path}[${index}] must contain a relation ID.`);
    return reference;
  });
}

export function normalizeRelationsForSave<T extends Record<string, unknown>>(
  section: T,
  relations: readonly RelationPathMetadata[],
  sectionPath = "section",
): T {
  let normalized: T = { ...section };

  for (const relation of relations) {
    normalized = mapPathValues(normalized, relation.path, (value, match) => {
      const path = `${sectionPath}.${match.path}`;
      return relation.kind === "many"
        ? normalizeRelationArray(value, path)
        : relationReference(value, path);
    });
  }

  return normalized;
}

export function normalizeSectionsForSave(sections: EditableSection[]): EditableSection[] {
  return sections.map((section, sectionIndex) => {
    const metadata = getBlockMetadata(section.__component);
    return normalizeRelationsForSave(
      section,
      metadata?.relations ?? [],
      `sections[${sectionIndex}]`,
    ) as EditableSection;
  });
}
