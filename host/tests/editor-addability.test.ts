import { describe, expect, it } from "vitest";
import { ADDABLE_SECTION_TYPES, createSection, isSectionAddable } from "@/lib/dashboard/editor/section-config";

describe("registry-driven editor addability", () => {
  it("uses explicit addable metadata instead of relation presence", () => {
    expect(ADDABLE_SECTION_TYPES.map(({ value }) => value)).toEqual([
      "blocks.hero",
      "blocks.image-banner",
      "blocks.faq-section",
      "blocks.newsletter-cta",
    ]);
    expect(isSectionAddable("blocks.hero")).toBe(true);
    expect(isSectionAddable("blocks.article-feed")).toBe(false);
    expect(isSectionAddable("blocks.event-feed")).toBe(false);
    expect(isSectionAddable("blocks.people-feed")).toBe(false);
  });

  it.each(ADDABLE_SECTION_TYPES)("creates an editable $label block with a stable identity", ({ value }) => {
    const created = createSection(value);

    expect(created.__component).toBe(value);
    expect(created.sectionId).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("creates independent Hero defaults with an editable first slide", () => {
    const first = createSection("blocks.hero");
    const second = createSection("blocks.hero");
    const firstSlides = first.slides as Array<Record<string, unknown>>;
    const secondSlides = second.slides as Array<Record<string, unknown>>;

    expect(first.sectionId).not.toBe(second.sectionId);
    expect(firstSlides).toHaveLength(1);
    expect(firstSlides[0]).toEqual(expect.objectContaining({
      tag: "",
      title: "",
      description: "",
      image: null,
    }));

    firstSlides[0].title = "Changed locally";
    expect(secondSlides[0].title).toBe("");
  });
});
