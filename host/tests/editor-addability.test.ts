import { describe, expect, it } from "vitest";
import { ADDABLE_SECTION_TYPES, DEFAULT_ADDABLE_SECTION_TYPE, isSectionAddable } from "@/lib/dashboard/editor/section-config";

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

  it("initializes the add-block control from the first addable registry entry", () => {
    expect(DEFAULT_ADDABLE_SECTION_TYPE).toBe(ADDABLE_SECTION_TYPES[0].value);
    expect(isSectionAddable(DEFAULT_ADDABLE_SECTION_TYPE)).toBe(true);
  });
});
