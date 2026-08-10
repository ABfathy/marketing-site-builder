import { describe, expect, it } from "vitest";
import { DASHBOARD_CACHE_CONTROL, DASHBOARD_ROBOTS, dashboardResponseHeaders } from "@/lib/dashboard/response";
import { isDashboardPageEditor } from "@/lib/dashboard/validate-response";

describe("dashboard response privacy", () => {
  it("marks dashboard responses private and non-indexable", () => {
    const headers = dashboardResponseHeaders("application/json; charset=utf-8");

    expect(headers.get("Cache-Control")).toBe(DASHBOARD_CACHE_CONTROL);
    expect(headers.get("X-Robots-Tag")).toBe(DASHBOARD_ROBOTS);
    expect(headers.get("content-type")).toBe("application/json; charset=utf-8");
  });
});

describe("dashboard editor response validation", () => {
  it("accepts typed block drafts and rejects malformed editor payloads", () => {
    expect(isDashboardPageEditor({ documentId: "page-1", currentUserId: 1, title: "Home", path: "/", locale: "en", seo: { metaTitle: "Home" }, sections: [{ __component: "blocks.hero", heading: "Welcome" }] })).toBe(true);
    expect(isDashboardPageEditor({ documentId: "page-1", title: "Home", path: "/", sections: [{ __component: "blocks.unknown" }] })).toBe(false);
    expect(isDashboardPageEditor({ documentId: "page-1", title: "Home", path: "/", seo: { metaTitle: 42 }, sections: [] })).toBe(false);
  });
});
