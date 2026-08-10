import { randomUUID } from 'node:crypto';

export const SECTION_ID_MAX_LENGTH = 96;
const SECTION_ID_PATTERN = /^[A-Za-z0-9_-]{8,96}$/;

export function isValidSectionId(value: unknown): value is string {
  return typeof value === 'string'
    && value.length <= SECTION_ID_MAX_LENGTH
    && SECTION_ID_PATTERN.test(value);
}

function safeLegacyPart(value: unknown): string {
  return String(value)
    .replace(/[^A-Za-z0-9_-]/g, '_')
    .slice(0, 48);
}

/**
 * Existing component rows have a stable database id, so use it as a
 * deterministic fallback until the section-id migration has run. New rows
 * receive a UUID and persist it through the normal page save path.
 */
export function sectionIdForValue(value: any, index = 0): string {
  if (isValidSectionId(value?.sectionId)) return value.sectionId;

  if (value?.id !== undefined && value?.id !== null) {
    const component = safeLegacyPart(value.__component || 'section');
    const rowId = safeLegacyPart(value.id);
    const legacy = `legacy_${component}_${rowId}`;
    if (isValidSectionId(legacy)) return legacy;
  }

  return `section_${randomUUID()}_${index}`.slice(0, SECTION_ID_MAX_LENGTH);
}

export function ensureSectionIds<T extends Record<string, any>>(sections: T[]): T[] {
  const seen = new Set<string>();
  return sections.map((section, index) => {
    let sectionId = sectionIdForValue(section, index);
    if (seen.has(sectionId)) sectionId = `section_${randomUUID()}_${index}`.slice(0, SECTION_ID_MAX_LENGTH);
    seen.add(sectionId);
    return section.sectionId === sectionId ? section : { ...section, sectionId };
  });
}
