import { afterEach, describe, expect, it, vi } from "vitest";
import { getSitePublicUrl, publicRootOriginFromHeaders, sitePublicPageUrl } from "@/lib/site/public-url";

describe("site public page URLs", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("uses the provided public root origin for platform-hosted sites", () => {
    expect(sitePublicPageUrl({ slug: "atelier", domain: null }, "/about", "ar", "https://blahblah.com/")).toBe("https://atelier.blahblah.com/ar/about");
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

  it("ignores a populated custom domain and keeps the supported tenant subdomain shape", () => {
    const site = { slug: "atelier", domain: "https://atelier.example.com" };

    expect(getSitePublicUrl(site, "https://blahblah.com/")).toBe("https://atelier.blahblah.com/");
    expect(sitePublicPageUrl(site, "/about", "en", "https://blahblah.com/")).toBe("https://atelier.blahblah.com/about");
    expect(sitePublicPageUrl(site, "/", "ar")).toBe("http://atelier.localhost/ar");
  });
});
