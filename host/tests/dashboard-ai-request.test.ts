import { describe, expect, it } from "vitest";
import { dashboardAiOriginAllowed, readDashboardAiChatRequest } from "@/lib/dashboard/ai/request";
import {
  DASHBOARD_AI_MAX_BRIEF_CHARACTERS,
  DASHBOARD_AI_MAX_CONVERSATION_MESSAGE_CHARACTERS,
  DASHBOARD_AI_MAX_CONVERSATION_MESSAGES,
} from "@/lib/dashboard/ai/conversation";

function validBody() {
  return {
    message: "Improve this FAQ",
    target: { organizationSlug: "acme", siteSlug: "signal", pageDocumentId: "page-1", locale: "en" },
    snapshot: {
      title: "Home",
      path: "/",
      pageType: "home",
      seo: null,
      sections: [{ __component: "blocks.faq-section", sectionId: "section-faq", items: [] }],
      pageRevision: 0,
      pageServerRevision: 2,
      pageRegionVersions: {},
    },
  };
}

describe("Dashboard AI request boundary", () => {
  it("accepts a bounded current-page snapshot", async () => {
    const parsed = await readDashboardAiChatRequest(new Request("http://host.test/api/ai/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(validBody()),
    }));
    expect(parsed.intent).toBe("edit_page");
    expect(parsed.target.pageDocumentId).toBe("page-1");
    expect(parsed.snapshot.sections[0].sectionId).toBe("section-faq");
    expect(parsed.scope).toBe("whole_page");
  });

  it("accepts selection scope only for an editable selected region", async () => {
    const selected = await readDashboardAiChatRequest(new Request("http://host.test/api/ai/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...validBody(),
        scope: "selected_region",
        selectedRegion: { kind: "page-section", sectionIndex: 0 },
      }),
    }));
    expect(selected.scope).toBe("selected_region");

    await expect(readDashboardAiChatRequest(new Request("http://host.test/api/ai/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...validBody(), scope: "selected_region", selectedRegion: null }),
    }))).rejects.toThrow(/editable Page region/i);
  });

  it("rejects cross-origin and oversized requests", async () => {
    expect(dashboardAiOriginAllowed(new Request("https://host.test/api/ai/chat", { headers: { origin: "https://evil.test" } }))).toBe(false);
    await expect(readDashboardAiChatRequest(new Request("http://host.test/api/ai/chat", {
      method: "POST",
      headers: { "content-length": "999999" },
      body: "{}",
    }))).rejects.toMatchObject({ status: 413 });
  });

  it("rejects the removed new-Page AI action", async () => {
    await expect(readDashboardAiChatRequest(new Request("http://host.test/api/ai/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        intent: "new_page",
        message: "Create a campaign Page",
        target: { organizationSlug: "acme", siteSlug: "signal", locale: "en", pageDocumentId: "ignored" },
      }),
    }))).rejects.toThrow(/no longer supported/i);
  });

  it("accepts a longer conversation and long assistant replies", async () => {
    const conversation = Array.from({ length: DASHBOARD_AI_MAX_CONVERSATION_MESSAGES }, (_, index) => ({
      role: index % 2 === 0 ? "user" : "assistant",
      content: `${index}-${"x".repeat(2_000)}`,
    }));
    const parsed = await readDashboardAiChatRequest(new Request("http://host.test/api/ai/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...validBody(),
        message: "Follow up on that",
        conversation: [
          ...conversation.slice(0, -1),
          { role: "assistant", content: "x".repeat(DASHBOARD_AI_MAX_CONVERSATION_MESSAGE_CHARACTERS) },
        ],
      }),
    }));

    expect(parsed.conversation).toHaveLength(DASHBOARD_AI_MAX_CONVERSATION_MESSAGES);
  });

  it("accepts the expanded brief limit", async () => {
    const parsed = await readDashboardAiChatRequest(new Request("http://host.test/api/ai/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...validBody(),
        message: "x".repeat(DASHBOARD_AI_MAX_BRIEF_CHARACTERS),
      }),
    }));

    expect(parsed.message).toHaveLength(DASHBOARD_AI_MAX_BRIEF_CHARACTERS);
  });

  it("rejects history beyond the expanded message count", async () => {
    await expect(readDashboardAiChatRequest(new Request("http://host.test/api/ai/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...validBody(),
        conversation: Array.from({ length: DASHBOARD_AI_MAX_CONVERSATION_MESSAGES + 1 }, (_, index) => ({
          role: index % 2 === 0 ? "user" : "assistant",
          content: "short",
        })),
      }),
    }))).rejects.toThrow(/Conversation is too long/i);
  });
});
