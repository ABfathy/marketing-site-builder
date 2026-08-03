import { describe, expect, it } from "vitest";
import { validateEditorDraft, type EditableSection } from "@/lib/dashboard/editor-validation";

const base = {
  title: "Home",
  path: "/",
  pageType: "home",
  seo: null,
  site: null,
};

function section(fields: Record<string, unknown>): EditableSection {
  return { __component: "blocks.hero", presentation: "standard", headingTreatment: "standard", imageTreatment: "standard", controlsTreatment: "standard", variant: "split", ...fields };
}

describe("dashboard editor validation", () => {
  it("mirrors page and optional SEO requirements", () => {
    expect(validateEditorDraft({ ...base, title: "", path: "home", pageType: "unknown", seo: { metaTitle: "", metaDescription: "", shareImage: null }, sections: [] })).toEqual(expect.arrayContaining([
      expect.objectContaining({ path: "editor-title" }),
      expect.objectContaining({ path: "editor-path" }),
      expect.objectContaining({ path: "editor-page-type" }),
      expect.objectContaining({ path: "editor-meta-title" }),
      expect.objectContaining({ path: "editor-meta-description" }),
    ]));
    expect(validateEditorDraft({ ...base, sections: [], seo: null })).toEqual([]);
  });

  it("blocks incomplete repeatable and image-backed blocks", () => {
    const issues = validateEditorDraft({
      ...base,
      sections: [
        section({ slides: [{ tag: "", title: "", description: "", image: null }] }),
        { __component: "blocks.image-banner", presentation: "standard", patternTreatment: "none", badgeTreatment: "inline", heading: "", variant: "editorial", width: "full-width", image: null },
        { __component: "blocks.faq-section", presentation: "standard", questionTreatment: "standard", indicatorTreatment: "plain", heading: "FAQ", items: [{ question: "", answer: "" }] },
        { __component: "blocks.newsletter-cta", layout: "full-width", presentation: "standard", formTreatment: "standard", quoteTreatment: "standard", heading: "" },
      ],
    });

    expect(issues.map((issue) => issue.message).join(" ")).toMatch(/Hero, slide 1: image is required/);
    expect(issues.map((issue) => issue.message).join(" ")).toMatch(/Image banner: image is required/);
    expect(issues.map((issue) => issue.message).join(" ")).toMatch(/question 1: question is required/);
    expect(issues.map((issue) => issue.message).join(" ")).toMatch(/Newsletter CTA: heading is required/);
  });

  it("accepts a complete hero slide without requiring an optional share image", () => {
    expect(validateEditorDraft({
      ...base,
      seo: { metaTitle: "Home", metaDescription: "A useful description", shareImage: null },
      sections: [section({ slides: [{ tag: "New", title: "A title", description: "A description", image: { id: 10 } }] })],
    })).toEqual([]);
  });
});
