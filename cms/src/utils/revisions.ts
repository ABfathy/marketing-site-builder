/**
 * Convert a persisted or request-provided edit revision into the integer
 * contract used by the dashboard.
 *
 * Older databases can contain NULL values because the field was added after
 * the rows were created. Invalid values must never reach Strapi's integer
 * validator as NaN.
 */
export function normalizeEditRevision(value: unknown, fallback = 0): number {
  const safeFallback = Number.isSafeInteger(fallback) && fallback >= 0 ? fallback : 0;
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) {
    return safeFallback;
  }

  const revision = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
  return Number.isSafeInteger(revision) && revision >= 0 ? revision : safeFallback;
}
