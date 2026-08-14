import { ApiError, FunctionCallingConfigMode, type GenerateContentResponse } from "@google/genai";
import { describe, expect, it, vi } from "vitest";
import {
  dashboardAiToolDeclarations,
  DashboardAiProviderError,
  generateDashboardAiTurn,
} from "@/lib/dashboard/ai/provider";

const environment = {
  enabled: true,
  project: "dashboard-ai-test",
  location: "global",
  model: "gemini-3.5-flash",
  timeoutMs: 1_000,
};

function clientFor(chunks: GenerateContentResponse[]) {
  const generateContentStream = vi.fn(async () => (async function* stream() {
    for (const chunk of chunks) yield chunk;
  })());
  return {
    client: { models: { generateContentStream } } as unknown as Parameters<typeof generateDashboardAiTurn>[0]["client"],
    generateContentStream,
  };
}

function clientForTurns(turns: GenerateContentResponse[][]) {
  let turn = 0;
  const generateContentStream = vi.fn(async () => {
    const chunks = turns[turn++] ?? [];
    return (async function* stream() {
      for (const chunk of chunks) yield chunk;
    })();
  });
  return {
    client: { models: { generateContentStream } } as unknown as Parameters<typeof generateDashboardAiTurn>[0]["client"],
    generateContentStream,
  };
}

function textChunk(text: string, finishReason?: string): GenerateContentResponse {
  return {
    candidates: [{
      content: { role: "model", parts: [{ text }] },
      ...(finishReason ? { finishReason } : {}),
    }],
  } as GenerateContentResponse;
}

function thoughtChunk(text: string): GenerateContentResponse {
  return {
    candidates: [{ content: { role: "model", parts: [{ text, thought: true }] } }],
  } as GenerateContentResponse;
}

function functionCallChunk(
  functionCall: { id?: string; name: string; args: Record<string, unknown> },
  thoughtSignature?: string,
): GenerateContentResponse {
  return {
    candidates: [{
      content: {
        role: "model",
        parts: [{ functionCall, ...(thoughtSignature ? { thoughtSignature } : {}) }],
      },
    }],
  } as GenerateContentResponse;
}

describe("Dashboard AI Gemini Agent Platform provider", () => {
  it("streams conversational text and returns its completed message", async () => {
    const { client, generateContentStream } = clientFor([
      thoughtChunk("I should inspect the Page structure first."),
      textChunk("This Page "),
      textChunk("has one FAQ."),
    ]);
    const onThoughtDelta = vi.fn();
    const onTextDelta = vi.fn();

    const turn = await generateDashboardAiTurn({ prompt: "context", environment, client, onThoughtDelta, onTextDelta });

    expect(turn).toEqual({ kind: "message", message: "This Page has one FAQ." });
    expect(onThoughtDelta).toHaveBeenCalledWith("I should inspect the Page structure first.");
    expect(onTextDelta).toHaveBeenNthCalledWith(1, "This Page ");
    expect(onTextDelta).toHaveBeenNthCalledWith(2, "has one FAQ.");
    expect(generateContentStream).toHaveBeenCalledWith(expect.objectContaining({
      model: "gemini-3.5-flash",
      contents: [{ role: "user", parts: [{ text: "context" }] }],
      config: expect.objectContaining({
        temperature: 0.1,
        systemInstruction: expect.stringContaining("Refer to a section by its human-facing heading once"),
        tools: expect.any(Array),
        maxOutputTokens: 16_384,
        thinkingConfig: { includeThoughts: true },
        toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.VALIDATED } },
        abortSignal: expect.any(AbortSignal),
      }),
    }));
  });

  it("returns a proposal tool call without exposing it as streamed text", async () => {
    const candidate = { summary: "Shorten hero", explanation: "Tighter copy.", operations: [], warnings: [] };
    const { client } = clientFor([functionCallChunk({ name: "propose_page_edits", args: candidate })]);
    const onTextDelta = vi.fn();

    await expect(generateDashboardAiTurn({ prompt: "context", environment, client, onTextDelta }))
      .resolves.toEqual({ kind: "proposal", toolName: "propose_page_edits", candidate });
    expect(onTextDelta).not.toHaveBeenCalled();
  });

  it("declares read-only and narrow proposal tools", () => {
    expect(dashboardAiToolDeclarations.map((tool) => tool.name)).toEqual([
      "audit_page",
      "search_site_media",
      "propose_copy_edit",
      "propose_section_edit",
      "propose_page_edits",
    ]);
  });

  it("executes a read-only tool and sends its result back before streaming the answer", async () => {
    const { client, generateContentStream } = clientForTurns([
      [functionCallChunk({ id: "audit-1", name: "audit_page", args: { focus: "all" } }, "opaque-signature")],
      [textChunk("The audit found "), textChunk("two warnings.")],
    ]);
    const executeReadTool = vi.fn(async () => ({ summary: { errors: 0, warnings: 2 }, issues: [] }));

    await expect(generateDashboardAiTurn({ prompt: "context", environment, client, executeReadTool }))
      .resolves.toEqual({ kind: "message", message: "The audit found two warnings." });
    expect(executeReadTool).toHaveBeenCalledWith({ name: "audit_page", args: { focus: "all" } });
    expect(generateContentStream).toHaveBeenCalledTimes(2);
    expect(generateContentStream).toHaveBeenNthCalledWith(2, expect.objectContaining({
      contents: expect.arrayContaining([
        expect.objectContaining({
          role: "model",
          parts: [expect.objectContaining({
            functionCall: expect.objectContaining({ name: "audit_page" }),
            thoughtSignature: "opaque-signature",
          })],
        }),
        expect.objectContaining({ role: "user", parts: [expect.objectContaining({ functionResponse: expect.objectContaining({ id: "audit-1", name: "audit_page" }) })] }),
      ]),
    }));
  });

  it("normalizes narrow copy and section tools into the existing proposal contract", async () => {
    const copy = clientFor([functionCallChunk({
      name: "propose_copy_edit",
      args: {
        summary: "Shorten heading",
        explanation: "Makes it easier to scan.",
        target: "section_field",
        sectionId: "hero-1",
        field: "heading",
        value: "A clearer future",
        warnings: [],
      },
    })]);
    await expect(generateDashboardAiTurn({ prompt: "context", environment, client: copy.client }))
      .resolves.toEqual({
        kind: "proposal",
        toolName: "propose_copy_edit",
        candidate: {
          summary: "Shorten heading",
          explanation: "Makes it easier to scan.",
          warnings: [],
          operations: [{ kind: "update_section", sectionId: "hero-1", changes: { heading: "A clearer future" } }],
        },
      });

    const section = clientFor([functionCallChunk({
      name: "propose_section_edit",
      args: { summary: "Refine hero", explanation: "Aligns the section.", sectionId: "hero-1", changes: { eyebrow: "Studio" }, warnings: [] },
    })]);
    await expect(generateDashboardAiTurn({ prompt: "context", environment, client: section.client }))
      .resolves.toMatchObject({
        kind: "proposal",
        toolName: "propose_section_edit",
        candidate: { operations: [{ kind: "update_section", sectionId: "hero-1", changes: { eyebrow: "Studio" } }] },
      });
  });

  it("rejects mixed text/tool output and maps Cloud quota safely", async () => {
    const { client } = clientFor([
      textChunk("I will change it."),
      functionCallChunk({ name: "propose_page_edits", args: {} }),
    ]);
    await expect(generateDashboardAiTurn({ prompt: "context", environment, client }))
      .rejects.toMatchObject({ status: 422 });

    const quotaClient = {
      models: { generateContentStream: vi.fn(async () => { throw new ApiError({ status: 429, message: "secret" }); }) },
    } as unknown as Parameters<typeof generateDashboardAiTurn>[0]["client"];
    await expect(generateDashboardAiTurn({ prompt: "context", environment, client: quotaClient }))
      .rejects.toMatchObject({ status: 429 });
  });

  it("reports token truncation and configured timeouts", async () => {
    const truncated = textChunk("An incomplete answer", "MAX_TOKENS");
    const { client } = clientFor([truncated]);
    await expect(generateDashboardAiTurn({ prompt: "context", environment, client }))
      .rejects.toMatchObject({ status: 422, message: expect.stringMatching(/too large/i) });

    const timeoutClient = {
      models: {
        generateContentStream: vi.fn(async ({ config }: { config?: { abortSignal?: AbortSignal } }) => (async function* stream() {
          await new Promise((_resolve, reject) => {
            config?.abortSignal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
          });
          yield textChunk("");
        })()),
      },
    } as unknown as Parameters<typeof generateDashboardAiTurn>[0]["client"];
    await expect(generateDashboardAiTurn({
      prompt: "context",
      environment: { ...environment, timeoutMs: 5 },
      client: timeoutClient,
    })).rejects.toMatchObject({ status: 504 });
  });

  it("reports malformed Gemini tool calls as a retryable edit error", async () => {
    const { client } = clientFor([textChunk("", "MALFORMED_FUNCTION_CALL")]);

    await expect(generateDashboardAiTurn({ prompt: "context", environment, client }))
      .rejects.toMatchObject({
        status: 422,
        message: expect.stringMatching(/invalid tool call/i),
      });
  });

  it("surfaces malformed provider turns as safe errors", async () => {
    const { client } = clientFor([functionCallChunk({ name: "unknown", args: {} })]);
    await expect(generateDashboardAiTurn({ prompt: "context", environment, client }))
      .rejects.toBeInstanceOf(DashboardAiProviderError);
  });
});
