import { describe, expect, it } from "vitest";
import { buildDashboardAiPrompt, DashboardAiPromptError } from "@/lib/dashboard/ai/prompt";
import type { DashboardAiAuthorizedContext } from "@/lib/dashboard/ai/context.server";
import type { DashboardAiEditPageChatRequest } from "@/lib/dashboard/ai/types";

function request(): DashboardAiEditPageChatRequest {
  return {
    intent: "edit_page",
    scope: "whole_page",
    message: "What could be clearer?",
    target: { organizationSlug: "acme", siteSlug: "signal", pageDocumentId: "page-1", locale: "en" },
    snapshot: {
      title: "Home",
      path: "/",
      pageType: "home",
      seo: null,
      sections: [{ __component: "blocks.faq-section", sectionId: "faq", heading: "FAQ", items: [] }],
      pageRevision: 0,
      pageServerRevision: 1,
      pageRegionVersions: {},
    },
  };
}

const context = {
  editor: { documentId: "page-1", currentUserId: 1 },
  page: { documentId: "page-1" },
  mediaAssets: [],
} as unknown as DashboardAiAuthorizedContext;

describe("Dashboard AI prompt", () => {
  it("frames the same verified context for conversation and explicit proposals", () => {
    const prompt = buildDashboardAiPrompt(request(), context);
    expect(prompt).toContain("Respond to the user");
    expect(prompt).toContain("proposalContract");
    expect(prompt).toContain("What could be clearer?");
    expect(prompt).toContain('"scope":"whole_page"');
    expect(prompt).toContain('"mediaLibrary"');
    expect(prompt).not.toContain('"availableMedia"');
  });

  it("identifies and constrains the exact selected region", () => {
    const input = request();
    input.scope = "selected_region";
    input.selectedRegion = { kind: "content-item", sectionIndex: 0, collection: "faq-items", itemIndex: 0 };
    const prompt = buildDashboardAiPrompt(input, context);
    expect(prompt).toContain('"collectionField":"items"');
    expect(prompt).toContain("server rejects broader proposals");
  });

  it("includes unsaved Page title and section edits in the prompt context", () => {
    const input = request();
    input.snapshot.title = "Home · manual title";
    input.snapshot.sections[0] = {
      ...input.snapshot.sections[0],
      heading: "Manual FAQ heading",
    };

    const prompt = buildDashboardAiPrompt(input, context);

    expect(prompt).toContain('"title":"Home · manual title"');
    expect(prompt).toContain('"heading":"Manual FAQ heading"');
  });

  it("rejects Page context that exceeds the prompt budget", () => {
    const input = request();
    input.snapshot.sections = Array.from({ length: 40 }, (_, index) => ({
      __component: "blocks.faq-section" as const,
      sectionId: `faq-${index}`,
      heading: "A".repeat(3_000),
      items: [],
    }));
    expect(() => buildDashboardAiPrompt(input, context)).toThrow(DashboardAiPromptError);
  });
});
