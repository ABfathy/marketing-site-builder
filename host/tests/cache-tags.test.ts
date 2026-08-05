import { describe, expect, it } from "vitest";
import {
  getDashboardCacheTags,
  getDeliveryCacheTags,
  getPageCacheTags,
  getSiteCacheTags,
  NEXT_CACHE_TAG_MAX_LENGTH,
  normalizeDeliveryLocale,
} from "@/lib/cms/cache-tags";

function expectBounded(tags: string[]) {
  expect(tags.every((tag) => tag.length <= NEXT_CACHE_TAG_MAX_LENGTH)).toBe(true);
}

describe("CMS cache tags", () => {
  it("uses one tag identity for equivalent site, locale, and path inputs", () => {
    expect(normalizeDeliveryLocale(" AR ")).toBe("ar");
    expect(getPageCacheTags(" Atelier ", "about///", "ar")).toEqual(
      getPageCacheTags("atelier", "/about", "ar"),
    );
    expect(getDeliveryCacheTags(" Atelier ", "about///", "ar")).toEqual([
      "site:atelier",
      "site:atelier:ar",
      "site-page:atelier:ar:/about",
    ]);
  });

  it("hashes long paths while retaining the page and locale prefix", () => {
    const path = `/section/${"a".repeat(600)}`;
    const [tag] = getPageCacheTags("atelier", path, "ar");

    expectBounded([tag]);
    expect(tag).toMatch(/^site-page:atelier:ar:hash:[0-9a-f]{64}$/);
    expect(getPageCacheTags("atelier", path, "ar")).toEqual([tag]);
  });

  it("hashes long slugs in every affected tag", () => {
    const siteSlug = `atelier-${"a".repeat(300)}`;
    const tags = [...getSiteCacheTags(siteSlug, "ar"), ...getPageCacheTags(siteSlug, "/about", "ar")];

    expectBounded(tags);
    expect(tags[0]).toMatch(/^site:hash:[0-9a-f]{64}$/);
    expect(tags[1]).toMatch(/^site:hash:[0-9a-f]{64}:ar$/);
    expect(tags[2]).toMatch(/^site-page:hash:[0-9a-f]{64}:ar:\/about$/);
  });

  it("bounds the localized site tag at the limit boundary", () => {
    const tags = getSiteCacheTags("a".repeat(250), "en");

    expectBounded(tags);
    expect(tags[0]).toBe(`site:${"a".repeat(250)}`);
    expect(tags[1]).toMatch(/^site:hash:[0-9a-f]{64}:en$/);
  });

  it("bounds dashboard path tags too", () => {
    const tags = getDashboardCacheTags(`organizations/${"a".repeat(600)}`);

    expectBounded(tags);
    expect(tags[0]).toBe("dashboard:organizations");
    expect(tags[1]).toMatch(/^dashboard:hash:[0-9a-f]{64}$/);
  });
});
