import { describe, expect, it } from "vitest";
import { sitePublicPageUrl } from "@/lib/site/public-url";

describe("site public page URLs", () => {
  it("keeps tenant paths and locale prefixes for platform-hosted sites", () => {
    expect(sitePublicPageUrl({ slug: "atelier", domain: null }, "/about", "ar")).toBe("/atelier/ar/about");
  });

  it("uses the custom domain origin without leaking the tenant slug", () => {
    expect(sitePublicPageUrl({ slug: "atelier", domain: "https://atelier.example.com" }, "/about", "en")).toBe("https://atelier.example.com/about");
    expect(sitePublicPageUrl({ slug: "atelier", domain: "https://atelier.example.com" }, "/", "ar")).toBe("https://atelier.example.com/ar");
  });
});
