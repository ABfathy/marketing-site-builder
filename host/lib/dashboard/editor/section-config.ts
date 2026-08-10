import type { DashboardPageSchedule } from "@/lib/dashboard/types";
import type { EditableSection } from "@/lib/dashboard/editor-validation";
import { blockMetadata, blockTypes, getBlockMetadata, isBlockType, type BlockType } from "@/lib/blocks/metadata";
import { ensureSectionId, ensureSectionIds } from "@/lib/dashboard/editor/section-identity";

export const SECTION_TYPES = blockTypes.map((value) => ({ value, label: blockMetadata[value].label }));

export const ADDABLE_SECTION_TYPES = SECTION_TYPES.filter(({ value }) => blockMetadata[value].addable);

if (ADDABLE_SECTION_TYPES.length === 0) {
  throw new Error("The block registry must define at least one addable section.");
}

export const DEFAULT_ADDABLE_SECTION_TYPE = ADDABLE_SECTION_TYPES[0].value;

export function scheduledDateLabel(schedule: DashboardPageSchedule): string {
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: schedule.timezone }).format(new Date(schedule.scheduledAt));
  } catch {
    return new Date(schedule.scheduledAt).toLocaleString();
  }
}

export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function asSections(values: unknown[]): EditableSection[] {
  const sections = values.flatMap((value) => {
    const record = asRecord(value);
    return isBlockType(record.__component)
      ? [{ ...record, __component: record.__component }]
      : [];
  });
  return ensureSectionIds(sections) as EditableSection[];
}

export function stringValue(value: unknown): string { return typeof value === "string" ? value : ""; }
export function numberValue(value: unknown, fallback: number): number { return typeof value === "number" && Number.isFinite(value) ? value : fallback; }
export function booleanValue(value: unknown, fallback = false): boolean { return typeof value === "boolean" ? value : fallback; }
export function recordArray(value: unknown): Array<Record<string, unknown>> { return Array.isArray(value) ? value.map(asRecord) : []; }

export function sectionLabel(component: string): string {
  return getBlockMetadata(component)?.label ?? "Section";
}

export function isSectionAddable(value: unknown): value is BlockType {
  return isBlockType(value) && blockMetadata[value].addable;
}

export function createSection(component: string): EditableSection {
  const metadata = getBlockMetadata(component);
  if (!metadata) throw new Error(`Unsupported block type: ${component}`);
  return ensureSectionId(structuredClone({ __component: component, ...metadata.defaults })) as EditableSection;
}
