export function normalizeEditRevision(value: unknown, fallback = 0): number {
  const safeFallback = Number.isSafeInteger(fallback) && fallback >= 0 ? fallback : 0;
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) {
    return safeFallback;
  }

  const revision = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
  return Number.isSafeInteger(revision) && revision >= 0 ? revision : safeFallback;
}
