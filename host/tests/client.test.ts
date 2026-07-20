import { afterEach, describe, expect, it, vi } from "vitest";
import { getDeliveryPage } from "@/lib/cms/client";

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
    expect(requestOptions.cache).toBe("no-store");
    expect(requestOptions.headers).toEqual({ Accept: "application/json" });
  });

  it("sends the server-only delivery token when configured", async () => {
    vi.stubEnv("STRAPI_URL", "http://cms.test");
    vi.stubEnv("DELIVERY_CACHE_STAGE", "production");
    vi.stubEnv("STRAPI_DELIVERY_TOKEN", "secret");
    const fetchMock = vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({ data: { site: { name: "Test", slug: "test" }, page: { title: "About", path: "/about", sections: [] } } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await getDeliveryPage("test", "/about");
    const [requestUrl, requestOptions] = fetchMock.mock.calls[0];
    expect(String(requestUrl)).toBe("http://cms.test/api/delivery/sites/test/page?path=%2Fabout");
    expect(requestOptions.headers).toEqual({ Accept: "application/json", Authorization: "Bearer secret" });
    expect(requestOptions.next).toEqual({ revalidate: 300, tags: ["site:test", "site-page:test:/about"] });
  });
});
