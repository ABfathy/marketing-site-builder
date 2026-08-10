export const SECTION_ID_MAX_LENGTH = 96;
const SECTION_ID_PATTERN = /^[A-Za-z0-9_-]{8,96}$/;

export function isStableSectionId(value: unknown): value is string {
  return typeof value === 'string'
    && value.length <= SECTION_ID_MAX_LENGTH
    && SECTION_ID_PATTERN.test(value);
}

export function createSectionId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  const random = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `section_${random}`;
}

export function ensureSectionId<T extends Record<string, unknown>>(section: T): T & { sectionId: string } {
  if (isStableSectionId(section.sectionId)) return section as T & { sectionId: string };
  return { ...section, sectionId: createSectionId() };
}

export function ensureSectionIds<T extends Record<string, unknown>>(sections: T[]): Array<T & { sectionId: string }> {
  const seen = new Set<string>();
  return sections.map((section) => {
    let next = ensureSectionId(section);
    if (seen.has(next.sectionId)) next = { ...next, sectionId: createSectionId() };
    seen.add(next.sectionId);
    return next;
  });
}
