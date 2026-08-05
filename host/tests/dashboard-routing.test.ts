import { describe, expect, it } from "vitest";
import { dashboardPagePath } from "@/lib/dashboard/routing";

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
});
