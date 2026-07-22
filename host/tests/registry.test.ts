import { describe, expect, it, vi } from "vitest";
import { blockRegistry, renderPageSection } from "@/components/blocks/registry";
import { resolveTheme } from "@/lib/theme/resolve";
import type { PageSection } from "@/lib/cms/types";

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
  it("covers every registered CMS component for every design", () => {
    for (const design of ["atelier", "meridian", "signal", "custom"] as const) {
      expect(Object.keys(blockRegistry[design]).sort()).toEqual([...blockKeys].sort());
    }
  });

  it("defaults unconfigured sections to the generic treatment", () => {
    const element = renderPageSection({ __component: "blocks.hero", slides: [] }, {
      designKey: "signal",
      theme: resolveTheme({ preset: "signal" }),
      blockIndex: 4,
    });

    expect(element).toMatchObject({ props: { context: { designKey: "custom", blockIndex: 4 } } });
  });

  it("allows curated home sections to opt into a registered treatment", () => {
    const element = renderPageSection({ __component: "blocks.hero", designTreatment: "signal", slides: [] }, {
      designKey: "atelier",
      theme: resolveTheme({ preset: "atelier" }),
      blockIndex: 4,
    });

    expect(element).toMatchObject({ props: { context: { designKey: "signal", blockIndex: 4 } } });
  });

  it("renders a visible development fallback for unknown CMS blocks", () => {
    vi.stubEnv("NODE_ENV", "development");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const element = renderPageSection({ __component: "blocks.unknown" } as unknown as PageSection, {
      designKey: "atelier",
      theme: resolveTheme({ preset: "atelier" }),
      blockIndex: 0,
    });

    expect(element).toMatchObject({ props: { "data-component": "blocks.unknown" } });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Unsupported CMS block"));
    warn.mockRestore();
  });
});
