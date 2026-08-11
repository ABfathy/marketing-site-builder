import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readDashboardSession: vi.fn(),
  getDashboardAiEnvironment: vi.fn(),
  loadDashboardAiAuthorizedContext: vi.fn(),
  buildDashboardAiPrompt: vi.fn(),
  generateDashboardAiTurn: vi.fn(),
  executeDashboardAiReadTool: vi.fn(),
  validateDashboardAiCandidate: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({ readDashboardSession: mocks.readDashboardSession }));
vi.mock("@/lib/dashboard/ai/environment", () => ({ getDashboardAiEnvironment: mocks.getDashboardAiEnvironment }));
vi.mock("@/lib/dashboard/ai/context.server", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/dashboard/ai/context.server")>(),
  loadDashboardAiAuthorizedContext: mocks.loadDashboardAiAuthorizedContext,
}));
vi.mock("@/lib/dashboard/ai/prompt", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/dashboard/ai/prompt")>(),
  buildDashboardAiPrompt: mocks.buildDashboardAiPrompt,
}));
vi.mock("@/lib/dashboard/ai/provider", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/dashboard/ai/provider")>(),
  generateDashboardAiTurn: mocks.generateDashboardAiTurn,
}));
vi.mock("@/lib/dashboard/ai/tool-runtime.server", () => ({
  executeDashboardAiReadTool: mocks.executeDashboardAiReadTool,
}));
vi.mock("@/lib/dashboard/ai/proposal", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/dashboard/ai/proposal")>(),
  validateDashboardAiCandidate: mocks.validateDashboardAiCandidate,
}));

import { POST } from "@/app/api/ai/chat/route";
import { DashboardAiContextError } from "@/lib/dashboard/ai/context.server";
import { DashboardAiProviderError } from "@/lib/dashboard/ai/provider";
import { resetDashboardAiRateLimitForTests } from "@/lib/dashboard/ai/rate-limit";

const session = { accessToken: "access", refreshToken: "refresh", accessExpiresAt: Date.now() + 60_000 };
const snapshot = {
  title: "Home",
  path: "/",
  pageType: "home",
  seo: null,
  sections: [{ __component: "blocks.faq-section", sectionId: "section-faq", items: [] }],
  pageRevision: 0,
  pageServerRevision: 2,
  pageRegionVersions: {},
};

function editRequest(body: Record<string, unknown> = {}) {
  return new Request("http://host.test/api/ai/chat", {
    method: "POST",
    headers: { origin: "http://host.test", "content-type": "application/json" },
    body: JSON.stringify({
      intent: "edit_page",
      message: "What should be clearer?",
      target: { organizationSlug: "acme", siteSlug: "signal", pageDocumentId: "page-1", locale: "en" },
      snapshot,
      ...body,
    }),
  });
}

function events(responseText: string) {
  return responseText.trim().split("\n").map((line) => JSON.parse(line));
}

describe("Dashboard AI streaming route", () => {
  beforeEach(() => {
    resetDashboardAiRateLimitForTests();
    Object.values(mocks).forEach((mock) => mock.mockReset());
    mocks.getDashboardAiEnvironment.mockReturnValue({ enabled: true, project: "test-project", location: "global", model: "gemini-3.5-flash", timeoutMs: 1000 });
    mocks.readDashboardSession.mockResolvedValue(session);
    mocks.loadDashboardAiAuthorizedContext.mockResolvedValue({
      editor: { documentId: "page-1", currentUserId: 1, title: "Home", path: "/", sections: [], regionVersions: {} },
      page: { documentId: "page-1", title: "Home", path: "/", status: "draft-only", hasDraft: true, hasPublished: false, role: "editor" },
      mediaAssets: [],
    });
    mocks.buildDashboardAiPrompt.mockReturnValue("verified prompt");
    mocks.executeDashboardAiReadTool.mockResolvedValue({ summary: { errors: 0, warnings: 0 }, issues: [] });
    mocks.generateDashboardAiTurn.mockImplementation(async ({ onTextDelta }) => {
      onTextDelta?.("This Page ");
      onTextDelta?.("has clear structure.");
      return { kind: "message", message: "This Page has clear structure." };
    });
    mocks.validateDashboardAiCandidate.mockReturnValue({ schemaVersion: 1, proposalId: "p1", intent: "edit_page", summary: "Improve", explanation: "Clearer", base: {}, operations: [], warnings: [] });
  });

  it("preserves pre-stream configuration, auth, and access failures as HTTP responses", async () => {
    mocks.getDashboardAiEnvironment.mockReturnValueOnce({ enabled: false, model: "gemini-3.5-flash", timeoutMs: 1000 });
    expect((await POST(editRequest())).status).toBe(404);

    mocks.readDashboardSession.mockResolvedValueOnce(null);
    expect((await POST(editRequest())).status).toBe(401);

    mocks.loadDashboardAiAuthorizedContext.mockRejectedValueOnce(new DashboardAiContextError("Viewers cannot use Dashboard AI.", 403));
    expect((await POST(editRequest())).status).toBe(403);
    expect(mocks.generateDashboardAiTurn).not.toHaveBeenCalled();
  });

  it("streams text deltas before committing the completed assistant message", async () => {
    const response = await POST(editRequest());
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/x-ndjson");
    expect(events(await response.text())).toEqual([
      { type: "text_delta", delta: "This Page " },
      { type: "text_delta", delta: "has clear structure." },
      { type: "message_complete", message: "This Page has clear structure." },
      { type: "done" },
    ]);
    expect(mocks.validateDashboardAiCandidate).not.toHaveBeenCalled();
  });

  it("streams thought summaries separately from the assistant answer", async () => {
    mocks.generateDashboardAiTurn.mockImplementationOnce(async ({ onThoughtDelta, onTextDelta }) => {
      onThoughtDelta?.("I’m checking the Page hierarchy.");
      onTextDelta?.("The hierarchy is clear.");
      return { kind: "message", message: "The hierarchy is clear." };
    });
    const response = await POST(editRequest());
    expect(events(await response.text())).toEqual([
      { type: "thought_delta", delta: "I’m checking the Page hierarchy." },
      { type: "text_delta", delta: "The hierarchy is clear." },
      { type: "message_complete", message: "The hierarchy is clear." },
      { type: "done" },
    ]);
  });

  it("reports automatic read-only tool activity before the answer", async () => {
    mocks.generateDashboardAiTurn.mockImplementationOnce(async ({ onTextDelta, executeReadTool }) => {
      await executeReadTool({ name: "audit_page", args: { focus: "all" } });
      onTextDelta("No blocking issues.");
      return { kind: "message", message: "No blocking issues." };
    });
    const response = await POST(editRequest({ message: "Audit this Page" }));
    expect(events(await response.text())).toEqual([
      { type: "tool_status", tool: "audit_page", message: "Auditing this Page…" },
      { type: "text_delta", delta: "No blocking issues." },
      { type: "message_complete", message: "No blocking issues." },
      { type: "done" },
    ]);
    expect(mocks.executeDashboardAiReadTool).toHaveBeenCalledWith(
      { name: "audit_page", args: { focus: "all" } },
      expect.objectContaining({ input: expect.objectContaining({ message: "Audit this Page" }) }),
    );
  });

  it("emits only a fully validated proposal event for edit tool calls", async () => {
    mocks.generateDashboardAiTurn.mockResolvedValueOnce({ kind: "proposal", candidate: { operations: [] } });
    const response = await POST(editRequest({ message: "Change the title" }));
    const streamEvents = events(await response.text());
    expect(mocks.validateDashboardAiCandidate).toHaveBeenCalled();
    expect(streamEvents).toMatchObject([
      { type: "proposal", message: "Clearer", proposal: { proposalId: "p1" } },
      { type: "done" },
    ]);
    expect(streamEvents.some((event) => event.type === "text_delta")).toBe(false);
  });

  it("encodes provider failures after streaming starts as safe error events", async () => {
    mocks.generateDashboardAiTurn.mockRejectedValueOnce(new DashboardAiProviderError("Gemini took too long to respond.", 504));
    const response = await POST(editRequest());
    expect(response.status).toBe(200);
    expect(events(await response.text())).toEqual([
      { type: "error", message: "Gemini took too long to respond." },
      { type: "done" },
    ]);
  });

  it("rejects proposals that escape selection scope", async () => {
    mocks.generateDashboardAiTurn.mockResolvedValueOnce({ kind: "proposal", toolName: "propose_page_edits", candidate: {} });
    mocks.validateDashboardAiCandidate.mockReturnValueOnce({
      schemaVersion: 1,
      proposalId: "outside-scope",
      intent: "edit_page",
      summary: "Change title",
      explanation: "Outside the selected section.",
      base: {},
      operations: [{ kind: "update_page_settings", changes: { title: "Elsewhere" } }],
      warnings: [],
    });
    const response = await POST(editRequest({
      message: "Change this section",
      scope: "selected_region",
      selectedRegion: { kind: "page-section", sectionIndex: 0 },
    }));
    expect(events(await response.text())).toEqual([
      { type: "error", message: "Miko returned a proposal that is not safe to apply. Try regenerating it." },
      { type: "done" },
    ]);
  });

  it("rejects the removed new-Page action before loading context", async () => {
    const response = await POST(editRequest({ intent: "new_page" }));
    expect(response.status).toBe(400);
    expect(mocks.loadDashboardAiAuthorizedContext).not.toHaveBeenCalled();
  });
});
