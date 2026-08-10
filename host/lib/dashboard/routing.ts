export function isEditorRoutePath(pathname: string): boolean {
  return /^\/organizations\/[^/]+\/sites\/[^/]+\/pages\/[^/]+\/edit\/?$/.test(pathname);
}

export function isDashboardPageDetailPath(pathname: string): boolean {
  return /^\/organizations\/[^/]+\/sites\/[^/]+\/pages\/[^/]+\/?$/.test(pathname);
}

export function dashboardParentHref(pathname: string): string | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return null;
  if (path === "/organizations") return "/";

  const pageMatch = path.match(/^(\/organizations\/[^/]+\/sites\/[^/]+)\/pages\/[^/]+(?:\/edit)?$/);
  if (pageMatch) return pageMatch[1];

  const siteMatch = path.match(/^(\/organizations\/[^/]+\/sites)\/[^/]+$/);
  if (siteMatch) return siteMatch[1];

  if (/^\/organizations\/[^/]+\/sites$/.test(path)) return "/organizations";
  if (/^\/organizations\/[^/]+$/.test(path)) return "/organizations";
  return "/";
}

export function isSafeDashboardApiPath(path: string[]): boolean {
  return path.length > 0 && path.every((segment) => (
    Boolean(segment) && segment !== "." && segment !== ".." && !/[\\/]/.test(segment)
  ));
}

export function dashboardPagePath(input: {
  organizationSlug: string;
  siteSlug: string;
  pageDocumentId: string;
  role?: "owner" | "admin" | "editor" | "viewer";
  hasDraft: boolean;
}): string {
  const base = `/organizations/${encodeURIComponent(input.organizationSlug)}/sites/${encodeURIComponent(input.siteSlug)}/pages/${encodeURIComponent(input.pageDocumentId)}`;
  return input.role !== "viewer" && input.hasDraft ? `${base}/edit` : base;
}
