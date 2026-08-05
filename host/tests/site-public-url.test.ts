import { afterEach, describe, expect, it, vi } from "vitest";
import { getSitePublicUrl } from "@/lib/cms/client";
import { publicRootOriginFromHeaders, sitePublicPageUrl } from "@/lib/site/public-url";

describe("site public page URLs", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("uses the configured public root domain for platform-hosted sites", () => {
    vi.stubEnv("ROOT_DOMAIN", "blahblah.com");
    expect(sitePublicPageUrl({ slug: "atelier", domain: null }, "/about", "ar")).toBe("https://atelier.blahblah.com/ar/about");
  });

  it("derives the public root domain from the dashboard host in the browser", () => {
    vi.stubGlobal("window", { location: { href: "https://dashboard.blahblah.com/organizations" } });
    expect(sitePublicPageUrl({ slug: "atelier", domain: null }, "/about", "en")).toBe("https://atelier.blahblah.com/about");
  });

  it("builds anonymous catalog links from the incoming dashboard host", () => {
    const rootOrigin = publicRootOriginFromHeaders(new Headers({ host: "dashboard.blahblah.com", "x-forwarded-proto": "https" }));
    expect(rootOrigin).toBe("https://blahblah.com/");
    expect(getSitePublicUrl({ slug: "atelier", domain: null }, rootOrigin)).toBe("https://atelier.blahblah.com/");
    expect(sitePublicPageUrl({ slug: "atelier", domain: null }, "/about", "en", rootOrigin)).toBe("https://atelier.blahblah.com/about");
  });

  it("keeps the localhost subdomain shape in local development", () => {
    vi.stubGlobal("window", { location: { href: "http://dashboard.localhost:3000/organizations" } });
    expect(sitePublicPageUrl({ slug: "atelier", domain: null }, "/about", "en")).toBe("http://atelier.localhost:3000/about");
  });

  it("keeps the server fallback on the canonical local subdomain", () => {
    vi.stubEnv("ROOT_DOMAIN", "");
    expect(sitePublicPageUrl({ slug: "atelier", domain: null }, "/about", "en")).toBe("http://atelier.localhost/about");
  });

  it("uses the custom domain origin without leaking the tenant slug", () => {
    expect(sitePublicPageUrl({ slug: "atelier", domain: "https://atelier.example.com" }, "/about", "en")).toBe("https://atelier.example.com/about");
    expect(sitePublicPageUrl({ slug: "atelier", domain: "https://atelier.example.com" }, "/", "ar")).toBe("https://atelier.example.com/ar");
  });
});
