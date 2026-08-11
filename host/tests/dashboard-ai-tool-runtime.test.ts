import { describe, expect, it } from "vitest";
import type { DashboardAiAuthorizedContext } from "@/lib/dashboard/ai/context.server";
import { executeDashboardAiReadTool } from "@/lib/dashboard/ai/tool-runtime.server";
import type { DashboardAiEditPageChatRequest } from "@/lib/dashboard/ai/types";

function input(): DashboardAiEditPageChatRequest {
  return {
    intent: "edit_page",
    scope: "whole_page",
    message: "Audit this Page",
    target: { organizationSlug: "acme", siteSlug: "signal", pageDocumentId: "page-1", locale: "en" },
    snapshot: {
      title: "Home",
      path: "/",
      pageType: "home",
      seo: null,
      sections: [{
        __component: "blocks.image-banner",
        sectionId: "banner-1",
        heading: "Studio",
        image: { documentId: "image-1", name: "Studio exterior", width: 1600, height: 900, alternativeText: null },
      }],
      pageRevision: 0,
      pageServerRevision: 1,
      pageRegionVersions: {},
    },
  };
}

const context = {
  editor: { documentId: "page-1", currentUserId: 1, site: null },
  page: { documentId: "page-1" },
  mediaAssets: [
    { id: 1, documentId: "media-1", name: "Bright studio exterior", alternativeText: "Sunlit studio", caption: "Architecture", width: 1600, height: 900 },
    { id: 2, documentId: "media-2", name: "Founder portrait", alternativeText: "Founder", caption: "Team", width: 800, height: 1200 },
  ],
} as unknown as DashboardAiAuthorizedContext;

describe("Dashboard AI read-only tool runtime", () => {
  it("audits authoritative draft structure, SEO, and image alternative text without mutation", async () => {
    const request = input();
    const before = structuredClone(request.snapshot);
    const result = await executeDashboardAiReadTool({ name: "audit_page", args: { focus: "all" } }, { input: request, context });
    expect(result).toMatchObject({
      summary: { warnings: expect.any(Number) },
      issues: expect.arrayContaining([
        expect.objectContaining({ category: "seo", message: "The Page has no SEO metadata." }),
        expect.objectContaining({ category: "accessibility", message: expect.stringMatching(/alternative text/i) }),
      ]),
    });
    expect(request.snapshot).toEqual(before);

    const seoOnly = await executeDashboardAiReadTool({ name: "audit_page", args: { focus: "seo" } }, { input: request, context });
    expect(seoOnly).toMatchObject({ focus: "seo" });
    expect((seoOnly.issues as Array<{ category: string }>).every((issue) => issue.category === "seo")).toBe(true);
  });

  it("searches only authorized Site media and respects orientation", async () => {
    const result = await executeDashboardAiReadTool({
      name: "search_site_media",
      args: { query: "studio architecture", orientation: "landscape" },
    }, { input: input(), context });
    expect(result).toMatchObject({
      requestedOrientation: "landscape",
      exactTextMatch: true,
      matches: [{ documentId: "media-1", orientation: "landscape" }],
    });
    expect(JSON.stringify(result)).not.toContain("media-2");
  });
});
