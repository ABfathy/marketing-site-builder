import { describe, expect, it } from "vitest";
import {
  initialMikoThoughtState,
  mikoThoughtPresentation,
  mikoThoughtReducer,
  segmentThoughtSummary,
} from "@/lib/dashboard/ai/thought-state";

describe("Miko thought state", () => {
  it("moves through reasoning, tool, answering, and completion phases", () => {
    const started = mikoThoughtReducer(initialMikoThoughtState, { type: "start" });
    const reasoning = mikoThoughtReducer(started, { type: "thought_delta", delta: "Checking the hero. " });
    const tool = mikoThoughtReducer(reasoning, { type: "tool_status", message: "Auditing this Page…" });
    const resumed = mikoThoughtReducer(tool, { type: "thought_delta", delta: "Comparing the metadata." });
    const answering = mikoThoughtReducer(resumed, { type: "text_delta" });
    const complete = mikoThoughtReducer(answering, { type: "message_complete" });

    expect(started).toMatchObject({ phase: "preparing", runId: 1, summary: "" });
    expect(tool).toMatchObject({ phase: "tool", toolMessage: "Auditing this Page…" });
    expect(resumed).toMatchObject({ phase: "reasoning", summary: "Checking the hero. Comparing the metadata." });
    expect(answering.phase).toBe("answering");
    expect(mikoThoughtPresentation(complete)).toMatchObject({
      label: "Response ready",
      tone: "success",
      terminal: true,
      autoDismissMs: 6_000,
    });
  });

  it("starts each request as a new dismissible run and preserves a bounded summary", () => {
    const first = mikoThoughtReducer(initialMikoThoughtState, { type: "start" });
    const second = mikoThoughtReducer(first, { type: "start" });
    const long = mikoThoughtReducer(second, { type: "thought_delta", delta: "x".repeat(3_000) });

    expect(second.runId).toBe(2);
    expect(long.summary).toHaveLength(2_400);
  });

  it("turns provider summaries into short completed rotation segments", () => {
    expect(segmentThoughtSummary(`## Plan\n- **Check** the hero hierarchy.\n- Compare metadata against the page.`)).toEqual([
      "Check the hero hierarchy.",
      "Compare metadata against the page.",
    ]);
    expect(segmentThoughtSummary("Still considering an unfinished idea")).toEqual([]);
  });

  it("provides persistent action states and temporary cancellation feedback", () => {
    const started = mikoThoughtReducer(initialMikoThoughtState, { type: "start" });
    expect(mikoThoughtPresentation(mikoThoughtReducer(started, { type: "proposal" }))).toMatchObject({
      tone: "success",
      autoDismissMs: null,
    });
    expect(mikoThoughtPresentation(mikoThoughtReducer(started, { type: "error" }))).toMatchObject({
      tone: "danger",
      autoDismissMs: null,
    });
    expect(mikoThoughtPresentation(mikoThoughtReducer(started, { type: "cancel" }))).toMatchObject({
      autoDismissMs: 5_000,
    });
  });
});
