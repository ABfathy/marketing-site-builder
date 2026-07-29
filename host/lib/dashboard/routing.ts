export const EDITOR_ROUTE_HEADER = "x-marketing-editor-route";

export function isEditorRoutePath(pathname: string): boolean {
  return /^\/organizations\/[^/]+\/sites\/[^/]+\/pages\/[^/]+\/edit\/?$/.test(pathname);
}
