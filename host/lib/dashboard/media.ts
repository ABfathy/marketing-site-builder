export function normalizeDashboardMediaUrls<T>(value: T, baseUrl: string): T {
  if (Array.isArray(value)) {
    return value.map((entry) => normalizeDashboardMediaUrls(entry, baseUrl)) as T;
  }
  if (!value || typeof value !== "object") return value;

  const record = value as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(record).map(([key, entry]) => {
      if (key === "url" && typeof entry === "string" && entry.startsWith("/")) {
        return [key, `${baseUrl}${entry}`];
      }
      return [key, normalizeDashboardMediaUrls(entry, baseUrl)];
    }),
  ) as T;
}
