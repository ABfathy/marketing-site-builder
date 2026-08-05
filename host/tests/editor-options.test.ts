import { describe, expect, it } from "vitest";
import { getBlockFieldOptions, getSchemaFieldOptions } from "@/lib/dashboard/editor/options";
import { blockMetadata, getBlockMetadata } from "@/lib/blocks/metadata";

describe("generated editor enum metadata", () => {
  it("exposes every People Feed treatment, including metric treatment", () => {
    expect(getBlockFieldOptions("blocks.people-feed", "metricTreatment")).toEqual([
      { value: "standard", label: "Standard" },
      { value: "accented", label: "Accented" },
    ]);
  });

  it("uses CMS schema enums for non-block editor controls", () => {
    expect(getSchemaFieldOptions("api::page.page", "pageType").map((option) => option.value)).toEqual([
      "home", "landing", "listing", "about", "contact",
    ]);
    expect(getSchemaFieldOptions("shared.link", "variant").map((option) => option.value)).toEqual([
      "default", "primary", "secondary",
    ]);
    expect(getSchemaFieldOptions("layout.header", "linksAlignment").map((option) => option.value)).toEqual([
      "left", "center", "right",
    ]);
  });

  it("keeps nested required paths in generated block metadata", () => {
    expect(getBlockMetadata("blocks.hero")?.required).toEqual(expect.arrayContaining([
      "slides.*.tag",
      "slides.*.title",
      "slides.*.description",
    ]));
    expect(getBlockMetadata("blocks.faq-section")?.required).toEqual(expect.arrayContaining([
      "items.*.question",
      "items.*.answer",
    ]));
  });

  it("keeps the People Feed registry default aligned with its CMS default", () => {
    expect(blockMetadata["blocks.people-feed"].defaults.showCoverage).toBe(false);
  });
});
