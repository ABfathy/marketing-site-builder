import { describe, expect, it } from "vitest";
import {
  applyDashboardAiProposal,
  assertDashboardAiProposalCurrent,
  assertDashboardAiProposalScope,
  buildDashboardAiProposalDiff,
  DashboardAiProposalValidationError,
  validateDashboardAiCandidate,
} from "@/lib/dashboard/ai/proposal";
import type { DashboardAiPageSnapshot } from "@/lib/dashboard/ai/types";

function snapshot(): DashboardAiPageSnapshot {
  return {
    title: "Home",
    path: "/",
    pageType: "home",
    seo: { metaTitle: "Home", metaDescription: "Welcome" },
    sections: [{
      __component: "blocks.faq-section",
      sectionId: "section-faq",
      presentation: "standard",
      questionTreatment: "standard",
      indicatorTreatment: "plain",
      eyebrow: "Help",
      heading: "Questions",
      description: "",
      items: [{ question: "When?", answer: "Today." }],
    }],
    pageRevision: 3,
    pageServerRevision: 8,
    pageRegionVersions: { "page-settings": "v1", "page-section:section-faq": "v2" },
  };
}

function context() {
  const current = snapshot();
  return {
    pageDocumentId: "page-1",
    locale: "en" as const,
    snapshot: current,
    authoritativeEditRevision: current.pageServerRevision,
    authoritativeRegionVersions: current.pageRegionVersions,
    mediaAssets: [],
  };
}

describe("Dashboard AI proposals", () => {
  it("validates allow-listed operations and applies them without mutating the base snapshot", () => {
    const before = snapshot();
    const proposal = validateDashboardAiCandidate({
      summary: "Sharpen the FAQ",
      explanation: "Makes the support copy direct and adds a final call to action.",
      operations: [
        { kind: "update_section", sectionId: "section-faq", changes: { heading: "Answers, without the runaround" } },
        { kind: "update_item", sectionId: "section-faq", field: "items", itemIndex: 0, changes: { answer: "Right now." } },
        { kind: "add_section", afterSectionId: "section-faq", section: { __component: "blocks.newsletter-cta", heading: "Keep learning" } },
      ],
      warnings: [],
    }, context());

    const result = applyDashboardAiProposal(before, proposal);
    expect(before.sections).toHaveLength(1);
    expect(result.snapshot.sections).toHaveLength(2);
    expect(result.snapshot.sections[0].heading).toBe("Answers, without the runaround");
    expect((result.snapshot.sections[0].items as Array<{ answer: string }>)[0].answer).toBe("Right now.");
    expect(result.structural).toBe(true);
    expect(result.affectedRegionKeys).toEqual(["page-section:section-faq", "page-layout"]);
    expect(buildDashboardAiProposalDiff(before, proposal)).toHaveLength(3);
  });

  it("rejects blocks that the registry does not allow editors to add", () => {
    expect(() => validateDashboardAiCandidate({
      summary: "Add articles",
      explanation: "Adds a feed.",
      operations: [{ kind: "add_section", afterSectionId: null, section: { __component: "blocks.article-feed" } }],
      warnings: [],
    }, context())).toThrow(/not addable/i);
  });

  it("rejects relation changes even inside an otherwise valid section update", () => {
    const current = snapshot();
    current.sections = [{
      __component: "blocks.hero",
      sectionId: "section-hero",
      slides: [{ tag: "Now", title: "Hello", description: "World", image: null, article: { documentId: "article-1" } }],
    }];
    expect(() => validateDashboardAiCandidate({
      summary: "Swap article",
      explanation: "Changes the relation.",
      operations: [{
        kind: "update_section",
        sectionId: "section-hero",
        changes: { slides: [{ tag: "Now", title: "Hello", description: "World", image: null, article: { documentId: "article-2" } }] },
      }],
      warnings: [],
    }, { ...context(), snapshot: current })).toThrow(/relation/i);
  });

  it("allows new Hero copy while keeping its nested article relations empty", () => {
    const proposal = validateDashboardAiCandidate({
      summary: "Add a campaign Hero",
      explanation: "Introduces the workshop without selecting related articles.",
      operations: [{
        kind: "add_section",
        afterSectionId: null,
        section: {
          __component: "blocks.hero",
          slides: [{ tag: "Summer", title: "Make something memorable", description: "A hands-on design workshop." }],
        },
      }],
      warnings: [],
    }, context());

    expect(proposal.operations[0].kind).toBe("add_section");
    expect(proposal.warnings).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: "missing_media", blocking: true }),
    ]));
  });

  it("anchors proposals to both CMS and local tab revisions", () => {
    const current = snapshot();
    const proposal = validateDashboardAiCandidate({
      summary: "Rename Page",
      explanation: "Uses a clearer title.",
      operations: [{ kind: "update_page_settings", changes: { title: "A clearer home" } }],
      warnings: [],
    }, context());

    expect(() => assertDashboardAiProposalCurrent(proposal, { pageDocumentId: "page-1", locale: "en", snapshot: current })).not.toThrow();
    expect(() => assertDashboardAiProposalCurrent(proposal, {
      pageDocumentId: "page-1",
      locale: "en",
      snapshot: { ...current, pageRevision: 4, title: "Edited while reviewing" },
    })).toThrow(DashboardAiProposalValidationError);
    expect(() => assertDashboardAiProposalCurrent(proposal, {
      pageDocumentId: "page-1",
      locale: "en",
      snapshot: { ...current, pageServerRevision: 9 },
    })).toThrow(/server/i);
  });

  it("merges partial SEO proposals without dropping existing metadata", () => {
    const current = snapshot();
    const proposal = validateDashboardAiCandidate({
      summary: "Improve the search title",
      explanation: "Keeps the description while making the title more specific.",
      operations: [{ kind: "update_page_settings", changes: { seo: { metaTitle: "A clearer home" } } }],
      warnings: [],
    }, context());

    const result = applyDashboardAiProposal(current, proposal);
    expect(result.snapshot.seo).toEqual({
      metaTitle: "A clearer home",
      metaDescription: "Welcome",
    });
    expect(buildDashboardAiProposalDiff(current, proposal)[0].after).toContain("Welcome");
  });

  it("enforces section and content-item selection scope", () => {
    const selectedSectionProposal = validateDashboardAiCandidate({
      summary: "Refine FAQ",
      explanation: "Updates only the selected section.",
      operations: [{ kind: "update_section", sectionId: "section-faq", changes: { heading: "Useful answers" } }],
      warnings: [],
    }, context());
    expect(() => assertDashboardAiProposalScope(selectedSectionProposal, {
      scope: "selected_region",
      selectedRegion: { kind: "page-section", sectionIndex: 0 },
      snapshot: snapshot(),
    })).not.toThrow();

    const pageProposal = validateDashboardAiCandidate({
      summary: "Rename Page",
      explanation: "Changes Page settings.",
      operations: [{ kind: "update_page_settings", changes: { title: "Elsewhere" } }],
      warnings: [],
    }, context());
    expect(() => assertDashboardAiProposalScope(pageProposal, {
      scope: "selected_region",
      selectedRegion: { kind: "page-section", sectionIndex: 0 },
      snapshot: snapshot(),
    })).toThrow(/outside the selected section/i);

    const itemProposal = validateDashboardAiCandidate({
      summary: "Clarify answer",
      explanation: "Updates one selected answer.",
      operations: [{ kind: "update_item", sectionId: "section-faq", field: "items", itemIndex: 0, changes: { answer: "Immediately." } }],
      warnings: [],
    }, context());
    expect(() => assertDashboardAiProposalScope(itemProposal, {
      scope: "selected_region",
      selectedRegion: { kind: "content-item", sectionIndex: 0, collection: "faq-items", itemIndex: 0 },
      snapshot: snapshot(),
    })).not.toThrow();
  });

});
