export const DASHBOARD_CACHE_CONTROL = "private, no-store";
export const DASHBOARD_ROBOTS = "noindex, nofollow";

export function dashboardResponseHeaders(contentType?: string | null): Headers {
  const headers = new Headers({
    "Cache-Control": DASHBOARD_CACHE_CONTROL,
    "X-Robots-Tag": DASHBOARD_ROBOTS,
  });
  if (contentType) headers.set("content-type", contentType);
  return headers;
}
