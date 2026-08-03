export function isEditorRoutePath(pathname: string): boolean {
  return /^\/organizations\/[^/]+\/sites\/[^/]+\/pages\/[^/]+\/edit\/?$/.test(pathname);
}
