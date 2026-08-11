import { blockMetadata, getBlockMetadata, isBlockType } from "@/lib/blocks/metadata";
import {
  createSection,
  isSectionAddable,
} from "@/lib/dashboard/editor/section-config";
import { getSchemaFieldValues } from "@/lib/dashboard/editor/options";
import type { EditableSection } from "@/lib/dashboard/editor-validation";
import { validateEditorDraft } from "@/lib/dashboard/editor-validation";
import { dashboardAiSnapshotFingerprint, stableDashboardAiJson } from "@/lib/dashboard/ai/fingerprint";
import type {
  DashboardAiModelCandidate,
  DashboardAiOperation,
  DashboardAiEditPageChatRequest,
  DashboardAiPageSnapshot,
  DashboardAiProposal,
  DashboardAiProposalDiff,
  DashboardAiWarning,
} from "@/lib/dashboard/ai/types";
import type { DashboardMediaAsset } from "@/lib/dashboard/types";
import { editorContentCollectionField } from "@/lib/site/editor-region";
import type { SiteLocale } from "@/lib/site/locale";

const MAX_OPERATIONS = 12;
const MAX_TEXT_LENGTH = 4_000;
const PAGE_TYPES = new Set(getSchemaFieldValues("api::page.page", "pageType"));
const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);

type ProposalValidationContext = {
  pageDocumentId: string;
  locale: SiteLocale;
  snapshot: DashboardAiPageSnapshot;
  authoritativeEditRevision: number;
  authoritativeRegionVersions: Record<string, string>;
  mediaAssets: DashboardMediaAsset[];
};

export class DashboardAiProposalValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DashboardAiProposalValidationError";
  }
}

function fail(message: string): never {
  throw new DashboardAiProposalValidationError(message);
}

function asObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return fail(`${label} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function exactKeys(value: Record<string, unknown>, allowed: readonly string[], label: string) {
  const allowedKeys = new Set(allowed);
  const extra = Object.keys(value).find((key) => !allowedKeys.has(key));
  if (extra) fail(`${label} contains unsupported field ${extra}.`);
}

function boundedString(value: unknown, label: string, allowEmpty = false): string {
  if (typeof value !== "string") fail(`${label} must be text.`);
  const text = value.trim();
  if (!allowEmpty && !text) fail(`${label} cannot be empty.`);
  if (text.length > MAX_TEXT_LENGTH) fail(`${label} is too long.`);
  return text;
}

function safeJsonValue(value: unknown, label: string, depth = 0): unknown {
  if (depth > 8) fail(`${label} is nested too deeply.`);
  if (value == null || typeof value === "boolean") return value;
  if (typeof value === "string") {
    if (value.length > MAX_TEXT_LENGTH) fail(`${label} contains text that is too long.`);
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) fail(`${label} contains an invalid number.`);
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > 40) fail(`${label} contains too many items.`);
    return value.map((entry, index) => safeJsonValue(entry, `${label}[${index}]`, depth + 1));
  }
  const record = asObject(value, label);
  const entries = Object.entries(record);
  if (entries.length > 50) fail(`${label} contains too many fields.`);
  return Object.fromEntries(entries.map(([key, entry]) => {
    if (FORBIDDEN_KEYS.has(key) || key.startsWith("$")) fail(`${label} contains an unsafe field.`);
    return [key, safeJsonValue(entry, `${label}.${key}`, depth + 1)];
  }));
}

function deepEqual(left: unknown, right: unknown): boolean {
  return stableDashboardAiJson(left) === stableDashboardAiJson(right);
}

function relationValuesAreEmpty(values: unknown[]): boolean {
  return values.every((value) => value == null || (Array.isArray(value) && value.length === 0));
}

function valuesAtPath(value: unknown, path: string): unknown[] {
  const segments = path.split(".");
  let current: unknown[] = [value];
  for (const segment of segments) {
    current = current.flatMap((entry) => {
      if (segment === "*") return Array.isArray(entry) ? entry : [];
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
      return [(entry as Record<string, unknown>)[segment]];
    });
  }
  return current;
}

function mediaReference(value: unknown): string | number | null {
  if (value == null) return null;
  if (typeof value === "string" || typeof value === "number") return value;
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (record.data !== undefined) return mediaReference(record.data);
  const reference = record.documentId ?? record.id;
  return typeof reference === "string" || typeof reference === "number" ? reference : null;
}

function validateMedia(section: EditableSection, mediaAssets: DashboardMediaAsset[], operationIndex: number): DashboardAiWarning[] {
  const metadata = getBlockMetadata(section.__component);
  if (!metadata) return [];
  const allowed = new Set<string | number>();
  for (const asset of mediaAssets) {
    if (typeof asset.documentId === "string") allowed.add(asset.documentId);
    if (typeof asset.id === "number" || typeof asset.id === "string") allowed.add(asset.id);
  }
  const warnings: DashboardAiWarning[] = [];
  for (const field of metadata.media) {
    for (const value of valuesAtPath(section, field.path)) {
      const reference = mediaReference(value);
      if (reference == null) {
        if (field.required) warnings.push({
          code: "missing_media",
          message: `${metadata.label} needs media before this proposal can be saved.`,
          blocking: true,
          operationIndex,
        });
        continue;
      }
      if (!allowed.has(reference)) fail(`Operation ${operationIndex + 1} references media outside this Site.`);
    }
  }
  return warnings;
}

function assertRelationsUnchanged(before: EditableSection, after: EditableSection, operationIndex: number) {
  const metadata = getBlockMetadata(before.__component);
  if (!metadata) return;
  for (const relation of metadata.relations) {
    if (!deepEqual(valuesAtPath(before, relation.path), valuesAtPath(after, relation.path))) {
      fail(`Operation ${operationIndex + 1} changes a relation, which is not supported in v1.`);
    }
  }
}

function validateFieldOptions(section: EditableSection, changedKeys: string[], operationIndex: number) {
  const metadata = getBlockMetadata(section.__component);
  if (!metadata) return;
  for (const key of changedKeys) {
    const field = (metadata.fields as Record<string, { options?: readonly string[] } | undefined>)[key];
    if (!field?.options) continue;
    const value = section[key];
    if (typeof value !== "string" || !field.options.includes(value)) {
      fail(`Operation ${operationIndex + 1} uses an unsupported ${key} value.`);
    }
  }
}

function normalizeSeo(value: unknown, mediaAssets: DashboardMediaAsset[]): DashboardAiPageSnapshot["seo"] {
  if (value === null) return null;
  const seo = asObject(value, "SEO changes");
  exactKeys(seo, ["metaTitle", "metaDescription", "shareImage"], "SEO changes");
  const normalized = {
    ...(seo.metaTitle !== undefined ? { metaTitle: boundedString(seo.metaTitle, "SEO title", true) } : {}),
    ...(seo.metaDescription !== undefined ? { metaDescription: boundedString(seo.metaDescription, "SEO description", true) } : {}),
    ...(seo.shareImage !== undefined ? { shareImage: safeJsonValue(seo.shareImage, "SEO share image") as DashboardAiPageSnapshot["seo"] extends infer Seo ? Seo extends { shareImage?: infer Image } ? Image : never : never } : {}),
  };
  if (normalized.shareImage !== undefined && normalized.shareImage !== null) {
    const reference = mediaReference(normalized.shareImage);
    const allowed = mediaAssets.some((asset) => asset.documentId === reference || asset.id === reference);
    if (reference == null || !allowed) fail("SEO changes reference media outside this Site.");
  }
  return normalized;
}

function normalizeOperation(
  value: unknown,
  index: number,
  sections: EditableSection[],
  mediaAssets: DashboardMediaAsset[],
): { operation: DashboardAiOperation; nextSections: EditableSection[]; warnings: DashboardAiWarning[] } {
  const record = asObject(value, `Operation ${index + 1}`);
  const kind = record.kind;
  if (kind === "update_page_settings") {
    exactKeys(record, ["kind", "changes"], `Operation ${index + 1}`);
    const changes = asObject(record.changes, `Operation ${index + 1} changes`);
    exactKeys(changes, ["title", "path", "pageType", "seo"], `Operation ${index + 1} changes`);
    const normalized: Extract<DashboardAiOperation, { kind: "update_page_settings" }>["changes"] = {};
    if (changes.title !== undefined) normalized.title = boundedString(changes.title, "Page title");
    if (changes.path !== undefined) {
      normalized.path = boundedString(changes.path, "Page path");
      if (!normalized.path.startsWith("/")) fail("Page path must start with /.");
    }
    if (changes.pageType !== undefined) {
      normalized.pageType = boundedString(changes.pageType, "Page type");
      if (!PAGE_TYPES.has(normalized.pageType)) fail("The proposal uses an unsupported Page type.");
    }
    if (changes.seo !== undefined) normalized.seo = normalizeSeo(changes.seo, mediaAssets);
    if (!Object.keys(normalized).length) fail(`Operation ${index + 1} has no changes.`);
    return { operation: { kind, changes: normalized }, nextSections: sections, warnings: [] };
  }

  if (kind === "add_section") {
    exactKeys(record, ["kind", "afterSectionId", "section"], `Operation ${index + 1}`);
    const sectionInput = asObject(record.section, `Operation ${index + 1} section`);
    const component = sectionInput.__component;
    if (!isBlockType(component) || !isSectionAddable(component)) {
      fail(`Operation ${index + 1} uses a block that is not addable.`);
    }
    const metadata = blockMetadata[component];
    const allowedKeys = new Set(["__component", ...Object.keys(metadata.defaults)]);
    const extra = Object.keys(sectionInput).find((key) => !allowedKeys.has(key));
    if (extra) fail(`Operation ${index + 1} contains unsupported block field ${extra}.`);
    const safeInput = safeJsonValue(sectionInput, `Operation ${index + 1} section`) as Record<string, unknown>;
    const section = { ...createSection(component), ...safeInput, __component: component } as EditableSection;
    validateFieldOptions(section, Object.keys(sectionInput), index);
    for (const relation of metadata.relations) {
      const proposedValues = valuesAtPath(section, relation.path);
      const defaultValues = valuesAtPath(metadata.defaults, relation.path);
      if (!deepEqual(proposedValues, defaultValues)
        && !(relationValuesAreEmpty(proposedValues) && relationValuesAreEmpty(defaultValues))) {
        fail(`Operation ${index + 1} changes a relation, which is not supported in v1.`);
      }
    }
    const afterSectionId = record.afterSectionId === null
      ? null
      : boundedString(record.afterSectionId, `Operation ${index + 1} afterSectionId`);
    if (afterSectionId && !sections.some((candidate) => candidate.sectionId === afterSectionId)) {
      fail(`Operation ${index + 1} targets a section that no longer exists.`);
    }
    const insertionIndex = afterSectionId
      ? sections.findIndex((candidate) => candidate.sectionId === afterSectionId) + 1
      : sections.length;
    const nextSections = [...sections];
    nextSections.splice(insertionIndex, 0, section);
    return {
      operation: { kind, afterSectionId, section },
      nextSections,
      warnings: validateMedia(section, mediaAssets, index),
    };
  }

  if (kind === "update_section") {
    exactKeys(record, ["kind", "sectionId", "changes"], `Operation ${index + 1}`);
    const sectionId = boundedString(record.sectionId, `Operation ${index + 1} sectionId`);
    const sectionIndex = sections.findIndex((section) => section.sectionId === sectionId);
    if (sectionIndex < 0) fail(`Operation ${index + 1} targets a section that no longer exists.`);
    const current = sections[sectionIndex];
    const changes = asObject(safeJsonValue(record.changes, `Operation ${index + 1} changes`), `Operation ${index + 1} changes`);
    if (!Object.keys(changes).length) fail(`Operation ${index + 1} has no changes.`);
    const metadata = blockMetadata[current.__component];
    const allowedKeys = new Set([...Object.keys(metadata.defaults), ...Object.keys(current)]);
    const extra = Object.keys(changes).find((key) => !allowedKeys.has(key) || key === "__component" || key === "sectionId");
    if (extra) fail(`Operation ${index + 1} contains unsupported block field ${extra}.`);
    const next = { ...current, ...changes } as EditableSection;
    assertRelationsUnchanged(current, next, index);
    validateFieldOptions(next, Object.keys(changes), index);
    const nextSections = sections.map((section, currentIndex) => currentIndex === sectionIndex ? next : section);
    return {
      operation: { kind, sectionId, changes },
      nextSections,
      warnings: validateMedia(next, mediaAssets, index),
    };
  }

  if (kind === "update_item") {
    exactKeys(record, ["kind", "sectionId", "field", "itemIndex", "changes"], `Operation ${index + 1}`);
    const sectionId = boundedString(record.sectionId, `Operation ${index + 1} sectionId`);
    const field = boundedString(record.field, `Operation ${index + 1} field`);
    const itemIndex = record.itemIndex;
    if (!Number.isSafeInteger(itemIndex) || (itemIndex as number) < 0) fail(`Operation ${index + 1} has an invalid item index.`);
    const sectionIndex = sections.findIndex((section) => section.sectionId === sectionId);
    if (sectionIndex < 0) fail(`Operation ${index + 1} targets a section that no longer exists.`);
    const current = sections[sectionIndex];
    const items = current[field];
    if (!Array.isArray(items) || !items[itemIndex as number] || typeof items[itemIndex as number] !== "object") {
      fail(`Operation ${index + 1} targets an item that no longer exists.`);
    }
    const changes = asObject(safeJsonValue(record.changes, `Operation ${index + 1} changes`), `Operation ${index + 1} changes`);
    if (!Object.keys(changes).length) fail(`Operation ${index + 1} has no changes.`);
    const currentItem = asObject(items[itemIndex as number], `Operation ${index + 1} current item`);
    const extra = Object.keys(changes).find((key) => !Object.prototype.hasOwnProperty.call(currentItem, key));
    if (extra) fail(`Operation ${index + 1} contains unsupported item field ${extra}.`);
    const nextItems = items.map((item, currentIndex) => currentIndex === itemIndex ? { ...asObject(item, "Item"), ...changes } : item);
    const next = { ...current, [field]: nextItems } as EditableSection;
    assertRelationsUnchanged(current, next, index);
    const nextSections = sections.map((section, currentIndex) => currentIndex === sectionIndex ? next : section);
    return {
      operation: { kind, sectionId, field, itemIndex: itemIndex as number, changes },
      nextSections,
      warnings: validateMedia(next, mediaAssets, index),
    };
  }

  return fail(`Operation ${index + 1} has an unsupported kind.`);
}

function normalizeWarning(value: unknown): DashboardAiWarning {
  const warning = asObject(value, "Proposal warning");
  exactKeys(warning, ["code", "message", "blocking", "operationIndex"], "Proposal warning");
  const code = warning.code;
  if (code !== "missing_media" && code !== "unsupported_relation" && code !== "review_required") {
    fail("Proposal warning has an unsupported code.");
  }
  if (typeof warning.blocking !== "boolean") fail("Proposal warning blocking must be true or false.");
  const operationIndex = warning.operationIndex;
  if (operationIndex !== undefined && (!Number.isSafeInteger(operationIndex) || (operationIndex as number) < 0)) {
    fail("Proposal warning has an invalid operation index.");
  }
  return {
    code,
    message: boundedString(warning.message, "Proposal warning"),
    blocking: warning.blocking,
    ...(operationIndex !== undefined ? { operationIndex: operationIndex as number } : {}),
  };
}

export function validateDashboardAiCandidate(value: unknown, context: ProposalValidationContext): DashboardAiProposal {
  const candidate = asObject(value, "Model proposal");
  exactKeys(candidate, ["summary", "explanation", "operations", "warnings"], "Model proposal");
  if (!Array.isArray(candidate.operations) || candidate.operations.length === 0) fail("The proposal has no operations.");
  if (candidate.operations.length > MAX_OPERATIONS) fail(`The proposal exceeds ${MAX_OPERATIONS} operations.`);
  if (!Array.isArray(candidate.warnings)) fail("Proposal warnings must be an array.");

  let sections = context.snapshot.sections;
  const operations: DashboardAiOperation[] = [];
  const validatorWarnings: DashboardAiWarning[] = [];
  for (const [index, operationValue] of candidate.operations.entries()) {
    const result = normalizeOperation(operationValue, index, sections, context.mediaAssets);
    operations.push(result.operation);
    sections = result.nextSections;
    validatorWarnings.push(...result.warnings);
  }

  const modelCandidate: DashboardAiModelCandidate = {
    summary: boundedString(candidate.summary, "Proposal summary"),
    explanation: boundedString(candidate.explanation, "Proposal explanation"),
    operations,
    warnings: candidate.warnings.map(normalizeWarning),
  };

  return {
    schemaVersion: 1,
    proposalId: crypto.randomUUID(),
    intent: "edit_page",
    ...modelCandidate,
    warnings: [...modelCandidate.warnings, ...validatorWarnings].filter((warning, index, warnings) => (
      warnings.findIndex((candidateWarning) => candidateWarning.code === warning.code
        && candidateWarning.message === warning.message
        && candidateWarning.operationIndex === warning.operationIndex) === index
    )),
    base: {
      pageDocumentId: context.pageDocumentId,
      locale: context.locale,
      editRevision: context.authoritativeEditRevision,
      localRevision: context.snapshot.pageRevision,
      snapshotFingerprint: dashboardAiSnapshotFingerprint(context.snapshot),
      regionVersions: { ...context.authoritativeRegionVersions },
    },
  };
}

export function assertDashboardAiProposalScope(
  proposal: DashboardAiProposal,
  input: Pick<DashboardAiEditPageChatRequest, "scope" | "selectedRegion" | "snapshot">,
): void {
  if (input.scope === "whole_page") return;
  const region = input.selectedRegion;
  if (!region || region.kind === "site-header" || region.kind === "site-footer") {
    fail("The selected Miko scope is not editable.");
  }
  if (region.kind === "page-settings") {
    if (proposal.operations.some((operation) => operation.kind !== "update_page_settings")) {
      fail("This proposal reaches outside Page settings.");
    }
    return;
  }
  const section = input.snapshot.sections[region.sectionIndex];
  if (!section?.sectionId) fail("The selected section is no longer available.");
  if (region.kind === "page-section") {
    if (proposal.operations.some((operation) => operation.kind === "update_page_settings"
      || operation.kind === "add_section"
      || operation.sectionId !== section.sectionId)) {
      fail("This proposal reaches outside the selected section.");
    }
    return;
  }
  const collectionField = editorContentCollectionField(region.collection);
  if (proposal.operations.some((operation) => operation.kind !== "update_item"
    || operation.sectionId !== section.sectionId
    || operation.field !== collectionField
    || operation.itemIndex !== region.itemIndex)) {
    fail("This proposal reaches outside the selected content item.");
  }
}

export function assertDashboardAiProposalCurrent(
  proposal: DashboardAiProposal,
  input: { pageDocumentId: string; locale: SiteLocale; snapshot: DashboardAiPageSnapshot },
): void {
  if (proposal.base.pageDocumentId !== input.pageDocumentId || proposal.base.locale !== input.locale) {
    fail("This proposal belongs to a different Page or language.");
  }
  if (proposal.base.editRevision !== input.snapshot.pageServerRevision) {
    fail("The Page changed on the server. Regenerate the proposal.");
  }
  if (proposal.base.localRevision !== input.snapshot.pageRevision
    || proposal.base.snapshotFingerprint !== dashboardAiSnapshotFingerprint(input.snapshot)) {
    fail("The Page changed in this tab. Regenerate the proposal.");
  }
  if (!deepEqual(proposal.base.regionVersions, input.snapshot.pageRegionVersions)) {
    fail("One or more Page regions changed. Regenerate the proposal.");
  }
}

export function applyDashboardAiProposal(snapshot: DashboardAiPageSnapshot, proposal: DashboardAiProposal): {
  snapshot: DashboardAiPageSnapshot;
  structural: boolean;
  affectedRegionKeys: string[];
} {
  let next: DashboardAiPageSnapshot = structuredClone(snapshot);
  let structural = false;
  const affected = new Set<string>();
  for (const operation of proposal.operations) {
    if (operation.kind === "update_page_settings") {
      const seo = operation.changes.seo === undefined
        ? next.seo
        : operation.changes.seo === null
          ? null
          : { ...(next.seo ?? {}), ...operation.changes.seo };
      next = { ...next, ...operation.changes, seo };
      affected.add("page-settings");
      continue;
    }
    if (operation.kind === "add_section") {
      const insertionIndex = operation.afterSectionId
        ? next.sections.findIndex((section) => section.sectionId === operation.afterSectionId) + 1
        : next.sections.length;
      const sections = [...next.sections];
      sections.splice(insertionIndex, 0, structuredClone(operation.section));
      next = { ...next, sections };
      structural = true;
      affected.add("page-layout");
      continue;
    }
    const sectionIndex = next.sections.findIndex((section) => section.sectionId === operation.sectionId);
    if (sectionIndex < 0) fail("A proposal target no longer exists. Regenerate the proposal.");
    const current = next.sections[sectionIndex];
    const updated = operation.kind === "update_section"
      ? { ...current, ...structuredClone(operation.changes) }
      : {
          ...current,
          [operation.field]: (current[operation.field] as unknown[]).map((item, index) => index === operation.itemIndex
            ? { ...asObject(item, "Item"), ...structuredClone(operation.changes) }
            : item),
        };
    next = {
      ...next,
      sections: next.sections.map((section, index) => index === sectionIndex ? updated as EditableSection : section),
    };
    affected.add(`page-section:${operation.sectionId}`);
  }
  return { snapshot: next, structural, affectedRegionKeys: [...affected] };
}

function compact(value: unknown): string {
  if (value == null || value === "") return "Not set";
  if (typeof value === "string") return value;
  return stableDashboardAiJson(value);
}

export function buildDashboardAiProposalDiff(snapshot: DashboardAiPageSnapshot, proposal: DashboardAiProposal): DashboardAiProposalDiff[] {
  const diffs: DashboardAiProposalDiff[] = [];
  let current = snapshot;
  for (const [operationIndex, operation] of proposal.operations.entries()) {
    if (operation.kind === "update_page_settings") {
      for (const [field, after] of Object.entries(operation.changes)) {
        const nextValue = field === "seo" && after !== null
          ? { ...(current.seo ?? {}), ...asObject(after, "SEO changes") }
          : after;
        diffs.push({ operationIndex, label: field === "seo" ? "SEO" : `Page ${field}`, before: compact(current[field as keyof DashboardAiPageSnapshot]), after: compact(nextValue) });
      }
    } else if (operation.kind === "add_section") {
      diffs.push({ operationIndex, label: `Add ${getBlockMetadata(operation.section.__component)?.label ?? "section"}`, before: "Not present", after: compact(operation.section) });
    } else if (operation.kind === "update_section") {
      const section = current.sections.find((candidate) => candidate.sectionId === operation.sectionId);
      for (const [field, after] of Object.entries(operation.changes)) {
        diffs.push({ operationIndex, label: `${getBlockMetadata(section?.__component)?.label ?? "Section"} · ${field}`, before: compact(section?.[field]), after: compact(after) });
      }
    } else {
      const section = current.sections.find((candidate) => candidate.sectionId === operation.sectionId);
      const item = Array.isArray(section?.[operation.field]) ? (section?.[operation.field] as unknown[])[operation.itemIndex] : null;
      for (const [field, after] of Object.entries(operation.changes)) {
        diffs.push({ operationIndex, label: `${getBlockMetadata(section?.__component)?.label ?? "Section"} · ${operation.field} ${operation.itemIndex + 1} · ${field}`, before: compact(item && typeof item === "object" ? (item as Record<string, unknown>)[field] : null), after: compact(after) });
      }
    }
    current = applyDashboardAiProposal(current, { ...proposal, operations: [operation] }).snapshot;
  }
  return diffs;
}

export function dashboardAiProposalValidationIssues(snapshot: DashboardAiPageSnapshot, proposal: DashboardAiProposal) {
  const applied = applyDashboardAiProposal(snapshot, proposal).snapshot;
  return validateEditorDraft({
    title: applied.title,
    path: applied.path,
    pageType: applied.pageType,
    seo: applied.seo,
    sections: applied.sections,
    site: null,
  });
}
