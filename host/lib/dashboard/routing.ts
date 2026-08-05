export function isEditorRoutePath(pathname: string): boolean {
  return /^\/organizations\/[^/]+\/sites\/[^/]+\/pages\/[^/]+\/edit\/?$/.test(pathname);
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
