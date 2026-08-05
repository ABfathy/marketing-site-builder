import { describe, expect, it } from "vitest";
import { normalizeRelationsForSave, normalizeSectionsForSave } from "@/lib/dashboard/editor-save";
import type { EditableSection } from "@/lib/dashboard/editor-validation";

describe("editor relation save payload", () => {
  it("reduces populated relation objects to stable IDs without dropping fields", () => {
    const sections: EditableSection[] = [{
      __component: "blocks.article-feed",
      heading: "Stories",
      futureSubtitleField: "Preserve me",
      articles: [{ documentId: "article-1", title: "First" }, { id: 22, title: "Second" }],
      featuredArticle: { documentId: "article-1", title: "First" },
      category: { id: 4, name: "Research" },
    }];

    expect(normalizeSectionsForSave(sections)).toEqual([{
      __component: "blocks.article-feed",
      heading: "Stories",
      futureSubtitleField: "Preserve me",
      articles: ["article-1", 22],
      featuredArticle: "article-1",
      category: 4,
    }]);
  });

  it("normalizes hero, event, and people relations", () => {
    const sections: EditableSection[] = [{
      __component: "blocks.hero",
      slides: [{ article: { documentId: "article-1" } }],
    }, {
      __component: "blocks.event-feed",
      events: [{ documentId: "event-1" }],
    }, {
      __component: "blocks.people-feed",
      people: [{ id: 9 }],
    }];

    expect(normalizeSectionsForSave(sections)).toMatchObject([
      { slides: [{ article: "article-1" }] },
      { events: ["event-1"] },
      { people: [9] },
    ]);
  });

  it("normalizes synthetic nested relation paths without block-specific branches", () => {
    const normalized = normalizeRelationsForSave({
      relation: { documentId: "relation-1", title: "Resolved" },
      relations: [{ id: 4, name: "First" }, { documentId: "relation-2" }],
      items: [
        { author: { id: 9, name: "Author" }, futureLabel: "Keep me" },
        { author: { documentId: "author-2" } },
      ],
    }, [
      { path: "relation", kind: "single" },
      { path: "relations", kind: "many" },
      { path: "items.*.author", kind: "single" },
    ]);

    expect(normalized).toEqual({
      relation: "relation-1",
      relations: [4, "relation-2"],
      items: [
        { author: 9, futureLabel: "Keep me" },
        { author: "author-2" },
      ],
    });
  });
});
