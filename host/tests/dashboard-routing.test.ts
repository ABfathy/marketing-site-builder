import { describe, expect, it } from "vitest";
import { dashboardPagePath, dashboardParentHref, isSafeDashboardApiPath } from "@/lib/dashboard/routing";

describe("dashboard page destinations", () => {
  const page = {
    organizationSlug: "marketing concepts",
    siteSlug: "atelier",
    pageDocumentId: "page-1",
  };

  it("opens published-only pages in the detail view for every role", () => {
    expect(dashboardPagePath({ ...page, role: "viewer", hasDraft: false })).toBe("/organizations/marketing%20concepts/sites/atelier/pages/page-1");
    expect(dashboardPagePath({ ...page, role: "admin", hasDraft: false })).toBe("/organizations/marketing%20concepts/sites/atelier/pages/page-1");
  });

  it("opens a draft in the editor for non-viewers", () => {
    expect(dashboardPagePath({ ...page, role: "editor", hasDraft: true })).toBe("/organizations/marketing%20concepts/sites/atelier/pages/page-1/edit");
  });

  it("keeps the dashboard proxy inside its route prefix", () => {
    expect(isSafeDashboardApiPath(["organizations", "acme", "sites"])).toBe(true);
    expect(isSafeDashboardApiPath(["..", "users"])).toBe(false);
    expect(isSafeDashboardApiPath(["organizations", "..", "users"])).toBe(false);
    expect(isSafeDashboardApiPath(["organizations/users"])).toBe(false);
  });

  it("provides deterministic parent navigation at every dashboard depth", () => {
    expect(dashboardParentHref("/")).toBeNull();
    expect(dashboardParentHref("/organizations")).toBe("/");
    expect(dashboardParentHref("/organizations/web-properties/sites")).toBe("/organizations");
    expect(dashboardParentHref("/organizations/web-properties/sites/product-docs")).toBe("/organizations/web-properties/sites");
    expect(dashboardParentHref("/organizations/web-properties/sites/product-docs/pages/home")).toBe("/organizations/web-properties/sites/product-docs");
    expect(dashboardParentHref("/organizations/web-properties/sites/product-docs/pages/home/edit")).toBe("/organizations/web-properties/sites/product-docs");
  });
});
