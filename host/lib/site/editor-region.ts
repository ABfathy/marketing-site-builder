export type EditorContentCollection = "slides" | "articles" | "events" | "people" | "faq-items";

export function editorContentCollectionField(collection: EditorContentCollection): string {
  return collection === "faq-items" ? "items" : collection;
}

export type EditorRegionId =
  | { kind: "page-settings" }
  | { kind: "site-header" }
  | { kind: "page-section"; sectionIndex: number }
  | { kind: "content-item"; sectionIndex: number; collection: EditorContentCollection; itemIndex: number }
  | { kind: "site-footer" };

export function editorRegionKey(region: EditorRegionId) {
  if (region.kind === "page-section") return `page-section:${region.sectionIndex}`;
  if (region.kind === "content-item") return `content-item:${region.sectionIndex}:${region.collection}:${region.itemIndex}`;
  return region.kind;
}

export function editorRegionLabel(region: EditorRegionId) {
  if (region.kind === "page-settings") return "Page settings";
  if (region.kind === "site-header") return "Site header";
  if (region.kind === "site-footer") return "Site footer";
  if (region.kind === "page-section") return "Page section";
  return `${region.collection.replace("-", " ")} ${region.itemIndex + 1}`;
}
