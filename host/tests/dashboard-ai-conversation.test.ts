import { describe, expect, it } from "vitest";
import {
  boundDashboardAiConversation,
  DASHBOARD_AI_MAX_CONVERSATION_CHARACTERS,
  DASHBOARD_AI_MAX_CONVERSATION_MESSAGE_CHARACTERS,
  DASHBOARD_AI_MAX_CONVERSATION_MESSAGES,
} from "@/lib/dashboard/ai/conversation";

describe("Dashboard AI conversation bounds", () => {
  it("keeps the newest messages and clips oversized replies for model context", () => {
    const result = boundDashboardAiConversation([
      { role: "user", content: "Earlier request" },
      { role: "assistant", content: "A".repeat(DASHBOARD_AI_MAX_CONVERSATION_MESSAGE_CHARACTERS + 500) },
      { role: "user", content: "Follow-up" },
    ]);

    expect(result).toHaveLength(3);
    expect(result[1].content.length).toBe(DASHBOARD_AI_MAX_CONVERSATION_MESSAGE_CHARACTERS);
    expect(result[1].content).toContain("Middle of this message omitted");
    expect(result[1].content.startsWith("A")).toBe(true);
    expect(result[1].content.endsWith("A")).toBe(true);
  });

  it("keeps the conversation inside both the turn and character budgets", () => {
    const result = boundDashboardAiConversation(Array.from({ length: 30 }, (_, index) => ({
      role: index % 2 === 0 ? "user" as const : "assistant" as const,
      content: `${index}-${"x".repeat(3_000)}`,
    })));

    expect(result.length).toBeLessThanOrEqual(DASHBOARD_AI_MAX_CONVERSATION_MESSAGES);
    expect(result.reduce((total, message) => total + message.content.length, 0))
      .toBeLessThanOrEqual(DASHBOARD_AI_MAX_CONVERSATION_CHARACTERS);
    expect(result.at(-1)?.content).toContain("29-");
  });
});
