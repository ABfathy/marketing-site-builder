import { describe, expect, it, vi } from "vitest";
import { blockRegistry, renderPageSection, rendererRegistry } from "@/components/blocks/registry";
import { resolveTheme } from "@/lib/theme/resolve";
import type { PageSection } from "@/lib/cms/types";
import { blockMetadata } from "@/lib/blocks/metadata";

const blockKeys = [
  "blocks.hero",
  "blocks.article-feed",
  "blocks.event-feed",
  "blocks.people-feed",
  "blocks.image-banner",
  "blocks.faq-section",
  "blocks.newsletter-cta",
] as const;

describe("CMS block registry", () => {
  it("covers every registered CMS component with one shared registry", () => {
    expect(Object.keys(blockRegistry).sort()).toEqual([...blockKeys].sort());
    expect(Object.keys(blockMetadata).sort()).toEqual([...blockKeys].sort());
    for (const component of blockKeys) {
      expect(blockRegistry[component]).toBeTypeOf("function");
    }
    for (const definition of Object.values(blockMetadata)) {
      expect(definition.label).toBeTruthy();
      expect(definition.renderer).toBeTruthy();
      expect(definition.renderer in rendererRegistry).toBe(true);
      expect(definition.editor).toBeTruthy();
      expect(definition.defaults).toBeTypeOf("object");
      expect(Array.isArray(definition.required)).toBe(true);
      expect(Array.isArray(definition.relations)).toBe(true);
    }
  });

  it("defaults unconfigured sections to the standard presentation", () => {
    const element = renderPageSection({ __component: "blocks.hero", slides: [] }, {
      theme: resolveTheme(),
      presentation: "standard",
      blockIndex: 4,
    });

    expect(element).toMatchObject({ props: { context: { presentation: "standard", blockIndex: 4 } } });
  });

  it.each([
    {
      name: "technical tokens with split hero and editorial banner",
      presentation: "technical" as const,
      theme: resolveTheme({ backgroundColor: "#0C0F18", headingFont: "outfit", bodyFont: "inter", labelFont: "inter", radiusStyle: "sharp" }),
      sections: [
        { __component: "blocks.hero", presentation: "technical", variant: "split", slides: [] },
        { __component: "blocks.image-banner", presentation: "technical", variant: "editorial", heading: "Report", image: null },
      ],
    },
    {
      name: "accented tokens with full-bleed hero and article grid",
      presentation: "accented" as const,
      theme: resolveTheme({ backgroundColor: "#F3F7F2", headingFont: "syne", bodyFont: "manrope", labelFont: "dm-mono", radiusStyle: "pill" }),
      sections: [
        { __component: "blocks.hero", presentation: "accented", variant: "full-bleed", slides: [] },
        { __component: "blocks.article-feed", presentation: "accented", layout: "grid", heading: "Stories", articles: [] },
      ],
    },
    {
      name: "custom tokens with orbit hero and report banner",
      presentation: "standard" as const,
      theme: resolveTheme({ backgroundColor: "#101820", surfaceColor: "#ffffff", surfaceAltColor: "#eeeeee", textColor: "#111111", mutedTextColor: "#666666", borderColor: "#dddddd", primaryColor: "#2456f5", accentColor: "#ff725c", secondaryColor: "#d8f36a", headingFont: "outfit", bodyFont: "inter", labelFont: "dm-mono", radiusStyle: "soft" }),
      sections: [
        { __component: "blocks.hero", presentation: "standard", variant: "orbit", slides: [] },
        { __component: "blocks.image-banner", presentation: "standard", variant: "report", heading: "Report", image: null },
      ],
    },
  ])("passes $name through the shared renderer", ({ presentation, theme, sections }) => {
    sections.forEach((section, index) => {
      const element = renderPageSection(section as PageSection, { theme, presentation, blockIndex: index });
      expect(element).toMatchObject({ props: { section, context: { presentation, theme } } });
    });
  });

  it("renders a visible development fallback for unknown CMS blocks", () => {
    vi.stubEnv("NODE_ENV", "development");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const element = renderPageSection({ __component: "blocks.unknown" } as unknown as PageSection, {
      theme: resolveTheme(),
      presentation: "standard",
      blockIndex: 0,
    });

    expect(element).toMatchObject({ props: { "data-component": "blocks.unknown" } });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Unsupported CMS block"));
    warn.mockRestore();
  });
});
