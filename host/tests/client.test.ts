import { afterEach, describe, expect, it, vi } from "vitest";
import { getDeliveryPage, getDeliverySite, getOrganizationSites, getOrganizations } from "@/lib/cms/client.server";
import { getDeliveryCacheTags, getPageCacheTags, getSiteCacheTags, normalizeDeliveryPath } from "@/lib/cms/cache-tags";
import { normalizeDashboardMediaUrls } from "@/lib/dashboard/media";

describe("CMS delivery client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("requests the published delivery route without exposing a browser credential", async () => {
    vi.stubEnv("STRAPI_URL", "http://cms.test");
    vi.stubEnv("NODE_ENV", "development");
    const fetchMock = vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({
        data: {
          locale: "en",
          site: { name: "Test", slug: "test", brandTheme: null },
          page: { title: "Home", path: "/", sections: [] },
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await getDeliveryPage("test", "/");
    expect(result?.page.title).toBe("Home");
    const [requestUrl, requestOptions] = fetchMock.mock.calls[0];
    expect(String(requestUrl)).toBe("http://cms.test/api/delivery/sites/test/page?path=%2F");
    expect(requestOptions.next).toEqual({ revalidate: 300, tags: ["site:test", "site:test:en", "site-page:test:en:/"] });
    expect(requestOptions.headers).toMatchObject({ Accept: "application/json" });
    expect(requestOptions.headers["X-Request-ID"]).toMatch(/^[a-z0-9-]+$/);
  });

  it("requests a published Site shell so tenant error states can inherit CMS theme tokens", async () => {
    vi.stubEnv("STRAPI_URL", "http://cms.test");
    vi.stubEnv("NODE_ENV", "development");
    const fetchMock = vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({
        data: {
          locale: "en",
          site: {
            name: "Meridian",
            slug: "meridian",
            brandTheme: { backgroundColor: "#0C0F18", primaryColor: "#F0A500" },
          },
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await getDeliverySite("meridian");
    expect(result?.brandTheme).toMatchObject({ backgroundColor: "#0C0F18", primaryColor: "#F0A500" });
    const [requestUrl, requestOptions] = fetchMock.mock.calls[0];
    expect(String(requestUrl)).toBe("http://cms.test/api/delivery/sites/meridian");
    expect(requestOptions.next).toEqual({ revalidate: 300, tags: ["site:meridian", "site:meridian:en"] });
    expect(requestOptions.headers).toMatchObject({ Accept: "application/json" });
    expect(requestOptions.headers["X-Request-ID"]).toMatch(/^[a-z0-9-]+$/);
  });

  it("sends the server-only delivery token when configured", async () => {
    vi.stubEnv("STRAPI_URL", "http://cms.test");
    vi.stubEnv("DELIVERY_CACHE_STAGE", "production");
    vi.stubEnv("STRAPI_DELIVERY_TOKEN", "secret");
    const fetchMock = vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({ data: { locale: "en", site: { name: "Test", slug: "test" }, page: { title: "About", path: "/about", sections: [] } } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await getDeliveryPage("test", "/about");
    const [requestUrl, requestOptions] = fetchMock.mock.calls[0];
    expect(String(requestUrl)).toBe("http://cms.test/api/delivery/sites/test/page?path=%2Fabout");
    expect(requestOptions.headers).toMatchObject({
      Accept: "application/json",
      Authorization: "Bearer secret",
    });
    expect(requestOptions.headers["X-Request-ID"]).toMatch(/^[a-z0-9-]+$/);
    expect(requestOptions.next).toEqual({ revalidate: 86400, tags: ["site:test", "site:test:en", "site-page:test:en:/about"] });
  });

  it("requests Arabic delivery with an explicit locale and keeps it in the cache key", async () => {
    vi.stubEnv("STRAPI_URL", "http://cms.test");
    vi.stubEnv("DELIVERY_CACHE_STAGE", "production");
    const fetchMock = vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({ data: { locale: "ar", site: { name: "اختبار", slug: "test" }, page: { title: "الرئيسية", path: "/", sections: [] } } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await getDeliveryPage("test", "/", "ar");
    expect(result?.locale).toBe("ar");
    const [requestUrl, requestOptions] = fetchMock.mock.calls[0];
    expect(String(requestUrl)).toBe("http://cms.test/api/delivery/sites/test/page?path=%2F&locale=ar");
    expect(requestOptions.next).toEqual({ revalidate: 86400, tags: ["site:test", "site:test:ar", "site-page:test:ar:/"] });
  });

  it("uses one canonical path for delivery requests and scoped cache invalidation", () => {
    expect(normalizeDeliveryPath("about///")).toBe("/about");
    expect(getSiteCacheTags("test", "ar")).toEqual(["site:test", "site:test:ar"]);
    expect(getPageCacheTags("test", "about///", "ar")).toEqual(["site-page:test:ar:/about"]);
    expect(getDeliveryCacheTags("test", "/about///", "ar")).toEqual([
      "site:test",
      "site:test:ar",
      "site-page:test:ar:/about",
    ]);
  });

  it("maps upstream failures to a safe correlated delivery error", async () => {
    vi.stubEnv("STRAPI_URL", "http://cms.test");
    const fetchMock = vi.fn().mockResolvedValue({ status: 503, ok: false });
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(getDeliveryPage("upstream-error", "/")).rejects.toMatchObject({
      name: "CmsDeliveryError",
      code: "CMS_UPSTREAM_ERROR",
      status: 502,
      upstreamStatus: 503,
    });
    expect(fetchMock.mock.calls[0][1].headers["X-Request-ID"]).toMatch(/^[a-z0-9-]+$/);
  });

  it("rejects a delivery payload returned for a different locale", async () => {
    vi.stubEnv("STRAPI_URL", "http://cms.test");
    const fetchMock = vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({ data: { locale: "en", site: { name: "Test", slug: "test" }, page: { title: "Home", path: "/", sections: [] } } }),
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(getDeliveryPage("locale-mismatch", "/", "ar")).rejects.toMatchObject({
      code: "CMS_INVALID_PAYLOAD",
      status: 502,
    });
  });

  it("maps transport failures and malformed payloads without exposing upstream details", async () => {
    vi.stubEnv("STRAPI_URL", "http://cms.test");
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("connection refused"))
      .mockResolvedValueOnce({ status: 200, ok: true, json: async () => ({ data: {} }) });
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(getDeliveryPage("transport-error", "/")).rejects.toMatchObject({
      code: "CMS_UNAVAILABLE",
      status: 503,
    });
    await expect(getDeliveryPage("invalid-payload", "/")).rejects.toMatchObject({
      code: "CMS_INVALID_PAYLOAD",
      status: 502,
    });
  });

  it("loads CMS-backed organizations and published sites through the dashboard delivery routes", async () => {
    vi.stubEnv("STRAPI_URL", "http://cms.test");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        json: async () => ({
          data: [{ name: "Marketing Concepts", slug: "marketing-concepts", description: "From CMS", siteCount: 1 }],
        }),
      })
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        json: async () => ({
          data: {
            organization: { name: "Marketing Concepts", slug: "marketing-concepts", description: "From CMS", siteCount: 1 },
            sites: [{ name: "Atelier", slug: "atelier", siteDescription: "From CMS", pageCount: 1, logo: { url: "/uploads/logo.png" } }],
          },
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getOrganizations()).resolves.toEqual([
      { name: "Marketing Concepts", slug: "marketing-concepts", description: "From CMS", siteCount: 1 },
    ]);
    await expect(getOrganizationSites("marketing-concepts")).resolves.toMatchObject({
      organization: { slug: "marketing-concepts" },
      sites: [{ slug: "atelier", logo: { url: "http://cms.test/uploads/logo.png" } }],
    });
    expect(String(fetchMock.mock.calls[0][0])).toBe("http://cms.test/api/delivery/organizations");
    expect(String(fetchMock.mock.calls[1][0])).toBe("http://cms.test/api/delivery/organizations/marketing-concepts");
  });

  it("normalizes nested relative media URLs returned by the dashboard proxy", () => {
    expect(normalizeDashboardMediaUrls({
      locale: "ar",
      site: { logo: { url: "/uploads/atelier-logo.png" } },
      page: { seo: { shareImage: { url: "/uploads/atelier-share.png" } }, sections: [{ image: { url: "/uploads/hero.png" } }] },
    }, "http://cms.test")).toEqual({
      locale: "ar",
      site: { logo: { url: "http://cms.test/uploads/atelier-logo.png" } },
      page: { seo: { shareImage: { url: "http://cms.test/uploads/atelier-share.png" } }, sections: [{ image: { url: "http://cms.test/uploads/hero.png" } }] },
    });
  });
});
