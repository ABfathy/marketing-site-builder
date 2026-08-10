import BLOCK_REGISTRY from '../block-registry/registry.generated.json';
import { getPathMatches, setPathValue } from './metadata-path';
import { ensureSectionIds, sectionIdForValue } from './section-identity';

type RelationKind = 'single' | 'many';
type RelationSpec = { uid: string; kind: RelationKind };
type RelationPlan = { path: string; spec: RelationSpec; references: Array<string | number> };

function blockDefinition(component: unknown) {
  return typeof component === 'string'
    ? BLOCK_REGISTRY[component as keyof typeof BLOCK_REGISTRY]
    : undefined;
}

function unwrapRelation(value: any): any {
  if (Array.isArray(value)) return value.map(unwrapRelation);
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  if (Object.prototype.hasOwnProperty.call(value, 'data')) return unwrapRelation(value.data);
  if (value.attributes && typeof value.attributes === 'object') return { ...value.attributes, id: value.id, documentId: value.documentId };
  return value;
}

function unwrapRelationTree(value: any): any {
  if (Array.isArray(value)) return value.map(unwrapRelationTree);
  if (!value || typeof value !== 'object') return value;
  if (Object.prototype.hasOwnProperty.call(value, 'data')) return unwrapRelationTree(value.data);
  if (value.attributes && typeof value.attributes === 'object') {
    return unwrapRelationTree({ ...value.attributes, id: value.id, documentId: value.documentId });
  }
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, unwrapRelationTree(entry)]));
}

function editorRelationReference(value: any): Record<string, string | number> | null {
  if (value == null) return null;
  if (typeof value === 'string' || typeof value === 'number') return { documentId: value };
  const relation = unwrapRelation(value);
  if (!relation || typeof relation !== 'object' || Array.isArray(relation)) return null;
  const reference: Record<string, string | number> = {};
  if (typeof relation.documentId === 'string' && relation.documentId) reference.documentId = relation.documentId;
  if (typeof relation.id === 'string' || typeof relation.id === 'number') reference.id = relation.id;
  for (const field of ['title', 'name', 'slug']) {
    if (typeof relation[field] === 'string' && relation[field]) reference[field] = relation[field];
  }
  return Object.keys(reference).length ? reference : null;
}

function setEditorRelationReference(value: any, segments: Array<string | number>, nextValue: any): any {
  if (!segments.length) return nextValue;
  const [segment, ...remaining] = segments;
  if (typeof segment === 'number') {
    if (!Array.isArray(value) || segment >= value.length) return value;
    const next = [...value];
    next[segment] = setEditorRelationReference(next[segment], remaining, nextValue);
    return next;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  return {
    ...value,
    [segment]: remaining.length
      ? setEditorRelationReference(value[segment], remaining, nextValue)
      : nextValue,
  };
}

export function mergeEditorRelationReferences(sanitizedSections: any[], rawSections: any[]): any[] {
  if (!Array.isArray(sanitizedSections)) return [];
  const merged = sanitizedSections.map((section: any, sectionIndex: number) => {
    const rawSection = unwrapRelationTree(rawSections?.[sectionIndex]);
    const sourceSection = rawSection?.__component === section?.__component ? rawSection : section;
    let next = { ...section, sectionId: sectionIdForValue(sourceSection, sectionIndex) };
    if (!rawSection || rawSection.__component !== section?.__component) return next;

    for (const relation of blockDefinition(section.__component)?.relations ?? []) {
      for (const match of getPathMatches(rawSection, relation.path)) {
        const rawValue = match.value;
        const nextValue = relation.kind === 'many'
          ? (Array.isArray(unwrapRelation(rawValue)) ? unwrapRelation(rawValue) : []).map(editorRelationReference).filter(Boolean)
          : rawValue == null ? null : editorRelationReference(rawValue);
        // Content API sanitization can remove relation keys entirely when the
        // user's role cannot query the related type directly. The dashboard
        // endpoint is already Site-authorized, so restore only the minimal
        // references needed to round-trip its editor payload.
        next = setEditorRelationReference(next, match.segments, nextValue);
      }
    }
    return next;
  });
  return ensureSectionIds(merged);
}

function relationReference(value: any, path: string): string | number | null {
  if (value == null) return null;
  if (typeof value === 'string' || typeof value === 'number') return value;
  const relation = unwrapRelation(value);
  const reference = relation?.documentId ?? relation?.id;
  if (typeof reference !== 'string' && typeof reference !== 'number') throw new Error(`${path} must contain a relation ID.`);
  return reference;
}

function addRelationPlan(
  plans: Map<string, RelationPlan>,
  pending: Array<{ spec: RelationSpec; reference: string | number; path: string }>,
  value: any,
  spec: RelationSpec,
  path: string,
) {
  if (value === undefined) return;
  if (spec.kind === 'single' && value === null) {
    plans.set(path, { path, spec, references: [] });
    return;
  }
  const values = spec.kind === 'many'
    ? (Array.isArray(value) ? value : (() => { throw new Error(`${path} must be an array of relation IDs.`); })())
    : [value];
  const references = values.map((entry: any, index: number) => {
    const reference = relationReference(entry, `${path}${spec.kind === 'many' ? `[${index}]` : ''}`);
    if (reference == null) throw new Error(`${path}${spec.kind === 'many' ? `[${index}]` : ''} must contain a relation ID.`);
    pending.push({ spec, reference, path });
    return reference;
  });
  plans.set(path, { path, spec, references });
}

function collectRelationPlans(data: Record<string, any>): {
  plans: Map<string, RelationPlan>;
  pending: Array<{ spec: RelationSpec; reference: string | number; path: string }>;
} {
  const plans = new Map<string, RelationPlan>();
  const pending: Array<{ spec: RelationSpec; reference: string | number; path: string }> = [];
  if (!Array.isArray(data.sections)) return { plans, pending };

  data.sections.forEach((section: any, sectionIndex: number) => {
    const sectionPath = `sections[${sectionIndex}]`;
    for (const relation of blockDefinition(section?.__component)?.relations ?? []) {
      const spec = relation as RelationSpec & { path: string };
      for (const match of getPathMatches(section, relation.path)) {
        addRelationPlan(plans, pending, match.value, spec, `${sectionPath}.${match.path}`);
      }
    }
  });
  return { plans, pending };
}

async function scopedRelationMap(
  strapi: any,
  siteDocumentId: string,
  pending: Array<{ spec: RelationSpec; reference: string | number; path: string }>,
): Promise<Map<string, string>> {
  const grouped = new Map<string, { spec: RelationSpec; references: Set<string> }>();
  for (const entry of pending) {
    const key = entry.spec.uid;
    const group = grouped.get(key) ?? { spec: entry.spec, references: new Set<string>() };
    group.references.add(String(entry.reference));
    grouped.set(key, group);
  }

  const maps = await Promise.all([...grouped.entries()].map(async ([uid, group]) => {
    const references = [...group.references];
    const numericReferences = references.filter((reference) => /^\d+$/.test(reference)).map((reference) => Number(reference));
    const records = await Promise.all(['draft', 'published'].flatMap((status) => {
      const queries = [];
      if (references.length) queries.push(strapi.documents(uid).findMany({ status, filters: { documentId: { $in: references }, site: { documentId: siteDocumentId } }, fields: ['id', 'documentId'], limit: 1000 }));
      if (numericReferences.length) queries.push(strapi.documents(uid).findMany({ status, filters: { id: { $in: numericReferences }, site: { documentId: siteDocumentId } }, fields: ['id', 'documentId'], limit: 1000 }));
      return queries;
    }));
    const allowed = new Map<string, string>();
    for (const record of records.flat()) {
      const canonical = String(record.documentId ?? record.id);
      if (record.documentId != null) allowed.set(String(record.documentId), canonical);
      if (record.id != null) allowed.set(String(record.id), canonical);
    }
    return [uid, allowed] as const;
  }));

  const allowedByUid = new Map(maps);
  for (const entry of pending) {
    if (!allowedByUid.get(entry.spec.uid)?.has(String(entry.reference))) {
      throw new Error(`${entry.path} references a record outside the current Site or an unknown record.`);
    }
  }

  const resolved = new Map<string, string>();
  for (const entry of pending) {
    const canonical = allowedByUid.get(entry.spec.uid)?.get(String(entry.reference));
    if (canonical) resolved.set(`${entry.spec.uid}:${entry.reference}`, canonical);
  }
  return resolved;
}

function writeRelationPlan(plan: RelationPlan | undefined, resolved: Map<string, string>): any {
  if (!plan) return undefined;
  const references = plan.references.map((reference) => {
    const canonical = resolved.get(`${plan.spec.uid}:${reference}`);
    if (!canonical) throw new Error(`${plan.path} references an unavailable relation.`);
    return canonical;
  });
  return plan.spec.kind === 'many' ? { set: references } : { connect: references };
}

export async function normalizePageRelations(data: Record<string, any>, strapi: any, siteDocumentId: string): Promise<Record<string, any>> {
  const { plans, pending } = collectRelationPlans(data);
  const resolved = await scopedRelationMap(strapi, siteDocumentId, pending);
  if (!Array.isArray(data.sections)) return { ...data };

  const sections = data.sections.map((section: any, sectionIndex: number) => {
    let next = { ...section };
    const sectionPath = `sections[${sectionIndex}]`;
    for (const relation of blockDefinition(section?.__component)?.relations ?? []) {
      for (const match of getPathMatches(section, relation.path)) {
        const plan = plans.get(`${sectionPath}.${match.path}`);
        if (!plan) continue;
        next = setPathValue(next, match.segments, match.value == null ? null : writeRelationPlan(plan, resolved));
      }
    }
    return next;
  });
  return { ...data, sections };
}
