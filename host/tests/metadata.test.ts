import { describe, expect, it } from "vitest";
import { buildMetadataForRequest, safeOrigin } from "@/lib/site/metadata";
import type { DeliveryData } from "@/lib/cms/types";

const data: DeliveryData = {
  locale: "en",
  site: {
    name: "Signal Demo",
    slug: "signal-demo",
    domain: "signal.example.com",
    siteDescription: "Site fallback description",
    favicon: { url: "https://cdn.example.com/favicon.png" },
    defaultSeo: {
      metaTitle: "Site title",
      metaDescription: "Site description",
      shareImage: { url: "https://cdn.example.com/site.png" },
    },
  },
  page: {
    title: "Homepage",
    path: "/",
    sections: [],
    seo: { metaTitle: "Page title", metaDescription: "Page description" },
  },
};

describe("site metadata", () => {
  it("uses page SEO first and generates the tenant canonical URL", () => {
    const metadata = buildMetadataForRequest(data, "ignored.example.com");
    expect(metadata.title).toBe("Page title");
    expect(metadata.description).toBe("Page description");
    expect(metadata.alternates?.canonical).toBe("https://signal.example.com/");
    expect(metadata.robots).toEqual({ index: true, follow: true });
    expect(metadata.icons).toEqual({ icon: "https://cdn.example.com/favicon.png" });
  });

  it("falls back to site SEO and then page/site names", () => {
    const siteFallback = { ...data, page: { ...data.page, title: "Fallback page", seo: null } };
    const metadata = buildMetadataForRequest(siteFallback, null);
    expect(metadata.title).toBe("Site title");
    expect(metadata.description).toBe("Site description");

    const nameFallback = { ...siteFallback, site: { ...siteFallback.site, defaultSeo: null } };
    expect(buildMetadataForRequest(nameFallback, null).title).toBe("Fallback page");
  });

  it("rejects unsupported canonical origins", () => {
    expect(safeOrigin("javascript:alert(1)", null)).toBeUndefined();
    expect(safeOrigin(null, "localhost:3000")).toBe("http://localhost:3000");
  });

  it("publishes locale alternates from the public route shape", () => {
    const localData = { ...data, site: { ...data.site, domain: null } };
    const metadata = buildMetadataForRequest(localData, "localhost:3000", "/signal-demo", "signal-demo");
    expect(metadata.alternates?.canonical).toBe("http://localhost:3000/signal-demo");
    expect(metadata.alternates?.languages).toEqual({
      en: "http://localhost:3000/signal-demo",
      ar: "http://localhost:3000/signal-demo/ar",
    });
  });
});
