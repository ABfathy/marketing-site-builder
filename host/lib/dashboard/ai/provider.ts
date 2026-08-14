import "server-only";

import {
  ApiError,
  FunctionCallingConfigMode,
  GoogleGenAI,
  type Content,
  type FunctionCall,
  type FunctionDeclaration,
  type GenerateContentResponse,
  type Part,
} from "@google/genai";
import type { DashboardAiEnvironment } from "@/lib/dashboard/ai/environment";
import type {
  DashboardAiMutationToolName,
  DashboardAiProviderTurn,
  DashboardAiReadToolCall,
  DashboardAiReadToolName,
} from "@/lib/dashboard/ai/types";

const AUDIT_PAGE: DashboardAiReadToolName = "audit_page";
const SEARCH_SITE_MEDIA: DashboardAiReadToolName = "search_site_media";
const PROPOSE_COPY_EDIT: DashboardAiMutationToolName = "propose_copy_edit";
const PROPOSE_SECTION_EDIT: DashboardAiMutationToolName = "propose_section_edit";
const PROPOSE_PAGE_EDITS: DashboardAiMutationToolName = "propose_page_edits";
const MAX_READ_TOOL_STEPS = 3;
const MAX_OUTPUT_TOKENS = 16_384;

const SYSTEM_INSTRUCTION = `You are Miko, a focused assistant inside a marketing Page editor.

Choose tools deterministically:
- For greetings, explanations, critique, brainstorming, and ordinary questions, answer with concise natural-language text without a tool.
- For an explicit Page audit, accessibility check, SEO check, or content-quality review, call audit_page. After receiving its result, explain the findings in natural language. Do not propose edits unless the user explicitly requested fixes.
- For questions or edits involving an image or the Site media library, call search_site_media before referring to an asset that is not already on the Page. After receiving results, answer in text or create a review-only proposal according to the user's explicit request.
- If an edit seems implied but the target or outcome is materially ambiguous, ask one concise clarifying question without a tool.
- For one explicit text-field change, call propose_copy_edit.
- For explicit changes confined to one existing section, call propose_section_edit.
- For explicit changes spanning multiple sections, Page settings plus sections, or adding a section, call propose_page_edits.

Examples:
- "What is this hero trying to say?" -> answer in text.
- "Audit this page for SEO and accessibility" -> audit_page, then explain.
- "Find a landscape studio image" -> search_site_media, then explain the matches.
- "Make the hero headline shorter" -> propose_copy_edit.
- "Rewrite this hero's headline, description, and eyebrow" -> propose_section_edit.
- "Tighten the hero and FAQ" -> propose_page_edits.
- "The hero feels weak" -> discuss why or ask what outcome the user wants; do not propose edits.

Mutation tools only create proposals for human review. Return exactly one mutation tool call and no surrounding text. Never claim changes were saved, published, scheduled, uploaded, or applied. Honor the supplied scope: selected_region means every mutation must target exactly the selected region; whole_page allows broader proposals. Use only fields, enum values, stable section IDs, item indexes, and media references verified in the supplied context or returned by search_site_media. Never change relations, Site headers, or Site footers. Never invent media IDs or URLs. If suitable required media is unavailable, explain that limitation in text instead of proposing an invalid block.

Response style:
- When prior conversation is supplied, use it to maintain continuity with the user's latest request. Do not repeat questions already answered and do not mention the internal context payload.
- For conversational replies, use concise plain language. For greetings, prefer one short paragraph and at most three bullets; do not recite a generic capability list unless the user asks for it.
- Use Markdown sparingly. Keep emphasis markers balanced and never leave raw or unmatched formatting tokens in the answer.
- Refer to a section by its human-facing heading once. Do not repeat a heading, add slash-prefixed duplicates, or combine a heading with its block type unless it improves clarity.

Keep all text specific, concise, accessible, locale-appropriate, and grounded in the supplied Page.`;

const warningsSchema = {
  type: "array",
  items: {
    type: "object",
    additionalProperties: false,
    properties: {
      code: { type: "string", enum: ["missing_media", "unsupported_relation", "review_required"] },
      message: { type: "string" },
      blocking: { type: "boolean" },
      operationIndex: { type: "integer", minimum: 0 },
    },
    required: ["code", "message", "blocking"],
  },
} as const;

const auditPageTool: FunctionDeclaration = {
  name: AUDIT_PAGE,
  description: "Run deterministic checks on the current Page. This is read-only and never changes the draft.",
  parametersJsonSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      focus: { type: "string", enum: ["all", "content", "seo", "accessibility"] },
    },
    required: ["focus"],
  },
};

const searchSiteMediaTool: FunctionDeclaration = {
  name: SEARCH_SITE_MEDIA,
  description: "Search authorized Site media by name, alternative text, caption, and orientation. This is read-only.",
  parametersJsonSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      query: { type: "string", description: "Short concrete description of the desired image." },
      orientation: { type: "string", enum: ["any", "landscape", "portrait", "square"] },
    },
    required: ["query", "orientation"],
  },
};

const proposeCopyEditTool: FunctionDeclaration = {
  name: PROPOSE_COPY_EDIT,
  description: "Propose one text-field change for review. Use only for a single explicit copy edit.",
  parametersJsonSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      summary: { type: "string" },
      explanation: { type: "string" },
      target: { type: "string", enum: ["page_field", "section_field", "item_field"] },
      sectionId: { type: "string" },
      collectionField: { type: "string" },
      itemIndex: { type: "integer", minimum: 0 },
      field: { type: "string", description: "Existing editable field name. Page fields support title, metaTitle, or metaDescription." },
      value: { type: "string" },
      warnings: warningsSchema,
    },
    required: ["summary", "explanation", "target", "field", "value", "warnings"],
  },
};

const proposeSectionEditTool: FunctionDeclaration = {
  name: PROPOSE_SECTION_EDIT,
  description: "Propose changes to fields on one existing section for review.",
  parametersJsonSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      summary: { type: "string" },
      explanation: { type: "string" },
      sectionId: { type: "string" },
      changes: { type: "object", additionalProperties: true },
      warnings: warningsSchema,
    },
    required: ["summary", "explanation", "sectionId", "changes", "warnings"],
  },
};

const proposePageEditsTool: FunctionDeclaration = {
  name: PROPOSE_PAGE_EDITS,
  description: "Create a review-only proposal spanning Page settings, multiple sections, or a new section.",
  parametersJsonSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      summary: { type: "string", description: "Short label for the proposed change." },
      explanation: { type: "string", description: "Concise explanation of what the proposal changes and why." },
      operations: {
        type: "array",
        minItems: 1,
        maxItems: 12,
        items: {
          type: "object",
          description: "One operation matching proposalContract in the verified editor context.",
          additionalProperties: true,
        },
      },
      warnings: warningsSchema,
    },
    required: ["summary", "explanation", "operations", "warnings"],
  },
};

export const dashboardAiToolDeclarations: FunctionDeclaration[] = [
  auditPageTool,
  searchSiteMediaTool,
  proposeCopyEditTool,
  proposeSectionEditTool,
  proposePageEditsTool,
];

type DashboardAiGenerationClient = {
  models: Pick<GoogleGenAI["models"], "generateContentStream">;
};

export class DashboardAiProviderError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
    this.name = "DashboardAiProviderError";
  }
}

export function createDashboardAiClient(environment: DashboardAiEnvironment): GoogleGenAI {
  if (!environment.project) {
    throw new DashboardAiProviderError("The Google Cloud project is not configured.", 503);
  }
  return new GoogleGenAI({
    enterprise: true,
    project: environment.project,
    location: environment.location,
    apiVersion: "v1",
  });
}

function mapApiError(error: ApiError): DashboardAiProviderError {
  if (error.status === 429) {
    return new DashboardAiProviderError("Gemini is busy or the Google Cloud quota is exhausted. Try again shortly.", 429);
  }
  if (error.status === 401 || error.status === 403) {
    return new DashboardAiProviderError("Google Cloud credentials were rejected. Check ADC and Agent Platform IAM access.", 503);
  }
  if (error.status === 400) {
    return new DashboardAiProviderError("Gemini could not use the configured model or request.", 502);
  }
  return new DashboardAiProviderError("Gemini is unavailable.");
}

function callKey(call: FunctionCall): string {
  return `${call.id ?? ""}:${call.name ?? ""}:${JSON.stringify(call.args ?? {})}`;
}

function responseParts(chunk: GenerateContentResponse): Part[] {
  return chunk.candidates?.[0]?.content?.parts ?? [];
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new DashboardAiProviderError(`${label} is invalid.`, 422);
  }
  return value as Record<string, unknown>;
}

function textField(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new DashboardAiProviderError(`${label} is invalid.`, 422);
  }
  return value.trim();
}

function proposalEnvelope(args: Record<string, unknown>) {
  return {
    summary: args.summary,
    explanation: args.explanation,
    warnings: args.warnings,
  };
}

function normalizeMutationCall(call: FunctionCall): { toolName: DashboardAiMutationToolName; candidate: unknown } {
  const args = record(call.args, "Miko proposal");
  if (call.name === PROPOSE_PAGE_EDITS) {
    return { toolName: PROPOSE_PAGE_EDITS, candidate: args };
  }
  if (call.name === PROPOSE_SECTION_EDIT) {
    return {
      toolName: PROPOSE_SECTION_EDIT,
      candidate: {
        ...proposalEnvelope(args),
        operations: [{
          kind: "update_section",
          sectionId: textField(args.sectionId, "Proposal section"),
          changes: args.changes,
        }],
      },
    };
  }
  if (call.name !== PROPOSE_COPY_EDIT) {
    throw new DashboardAiProviderError("Miko returned an unsupported action.", 422);
  }
  const target = textField(args.target, "Copy target");
  const field = textField(args.field, "Copy field");
  const value = textField(args.value, "Copy value");
  let operation: Record<string, unknown>;
  if (target === "page_field") {
    if (field === "title") operation = { kind: "update_page_settings", changes: { title: value } };
    else if (field === "metaTitle" || field === "metaDescription") {
      operation = { kind: "update_page_settings", changes: { seo: { [field]: value } } };
    } else throw new DashboardAiProviderError("Miko selected an unsupported Page copy field.", 422);
  } else if (target === "section_field") {
    operation = {
      kind: "update_section",
      sectionId: textField(args.sectionId, "Copy section"),
      changes: { [field]: value },
    };
  } else if (target === "item_field") {
    if (!Number.isSafeInteger(args.itemIndex) || (args.itemIndex as number) < 0) {
      throw new DashboardAiProviderError("Miko selected an invalid item.", 422);
    }
    operation = {
      kind: "update_item",
      sectionId: textField(args.sectionId, "Copy section"),
      field: textField(args.collectionField, "Copy collection"),
      itemIndex: args.itemIndex,
      changes: { [field]: value },
    };
  } else throw new DashboardAiProviderError("Miko selected an unsupported copy target.", 422);
  return {
    toolName: PROPOSE_COPY_EDIT,
    candidate: { ...proposalEnvelope(args), operations: [operation] },
  };
}

function isReadToolName(name: string | undefined): name is DashboardAiReadToolName {
  return name === AUDIT_PAGE || name === SEARCH_SITE_MEDIA;
}

export async function generateDashboardAiTurn({
  prompt,
  environment,
  signal,
  client,
  onThoughtDelta,
  onTextDelta,
  executeReadTool,
}: {
  prompt: string;
  environment: DashboardAiEnvironment;
  signal?: AbortSignal;
  client?: DashboardAiGenerationClient;
  onThoughtDelta?: (delta: string) => void;
  onTextDelta?: (delta: string) => void;
  executeReadTool?: (call: DashboardAiReadToolCall) => Promise<Record<string, unknown>>;
}): Promise<DashboardAiProviderTurn> {
  if (!environment.project) throw new DashboardAiProviderError("The Google Cloud project is not configured.", 503);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort("timeout"), environment.timeoutMs);
  const abort = () => controller.abort(signal?.reason);
  signal?.addEventListener("abort", abort, { once: true });
  const contents: Content[] = [{ role: "user", parts: [{ text: prompt }] }];

  try {
    for (let step = 0; step <= MAX_READ_TOOL_STEPS; step += 1) {
      const stream = await (client ?? createDashboardAiClient(environment)).models.generateContentStream({
        model: environment.model,
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          temperature: 0.1,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          thinkingConfig: { includeThoughts: true },
          tools: [{ functionDeclarations: dashboardAiToolDeclarations }],
          // VALIDATED keeps the model's natural-language path available while
          // requiring every emitted tool call to match one of these schemas.
          toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.VALIDATED } },
          abortSignal: controller.signal,
          labels: { feature: "dashboard-ai" },
        },
      });
      let text = "";
      let blockReason: string | undefined;
      let finishReason: string | undefined;
      const modelParts: Part[] = [];
      const calls = new Map<string, FunctionCall>();
      for await (const chunk of stream) {
        blockReason = chunk.promptFeedback?.blockReason ?? blockReason;
        finishReason = chunk.candidates?.[0]?.finishReason ?? finishReason;
        for (const part of responseParts(chunk)) {
          modelParts.push(part);
          if (typeof part.text === "string" && part.thought) {
            if (part.text) onThoughtDelta?.(part.text);
          } else if (typeof part.text === "string") {
            if (part.text && calls.size) {
              throw new DashboardAiProviderError("Miko returned an ambiguous response. Try again.", 422);
            }
            text += part.text;
            if (part.text) onTextDelta?.(part.text);
          }
          if (part.functionCall) {
            if (text.trim()) throw new DashboardAiProviderError("Miko returned an ambiguous response. Try again.", 422);
            calls.set(callKey(part.functionCall), part.functionCall);
          }
        }
      }

      if (finishReason === "MAX_TOKENS") {
        throw new DashboardAiProviderError("Miko's response was too large. Try a narrower request.", 422);
      }
      if (finishReason === "MALFORMED_FUNCTION_CALL" || finishReason === "UNEXPECTED_TOOL_CALL") {
        throw new DashboardAiProviderError("Gemini returned an invalid tool call. Try rephrasing the edit.", 422);
      }
      if (finishReason === "TOO_MANY_TOOL_CALLS") {
        throw new DashboardAiProviderError("Gemini returned too many tool calls. Try a narrower request.", 422);
      }
      if (calls.size > 1) throw new DashboardAiProviderError("Miko returned more than one tool call. Try again.", 422);
      const call = [...calls.values()][0];
      if (!call) {
        const message = text.trim();
        if (message) return { kind: "message", message };
        if (blockReason || finishReason === "SAFETY" || finishReason === "BLOCKLIST" || finishReason === "PROHIBITED_CONTENT") {
          throw new DashboardAiProviderError("Gemini declined this request. Rephrase it and try again.", 422);
        }
        throw new DashboardAiProviderError("Gemini returned an empty response.");
      }
      if (!isReadToolName(call.name)) {
        const proposal = normalizeMutationCall(call);
        return { kind: "proposal", ...proposal };
      }
      if (!executeReadTool) throw new DashboardAiProviderError("Miko's read tools are unavailable.", 503);
      if (step === MAX_READ_TOOL_STEPS) throw new DashboardAiProviderError("Miko used too many read tools. Try a narrower request.", 422);
      const args = record(call.args, "Miko read tool");
      let output: Record<string, unknown>;
      try {
        output = await executeReadTool({ name: call.name, args });
      } catch {
        throw new DashboardAiProviderError("Miko could not complete its read-only check.", 422);
      }
      contents.push(
        // Preserve the exact model parts so function-call thought signatures survive
        // the next request. Gemini can reject reconstructed tool history with a 400.
        { role: "model", parts: modelParts },
        {
          role: "user",
          parts: [{
            functionResponse: {
              ...(call.id ? { id: call.id } : {}),
              name: call.name,
              response: { output },
            },
          }],
        },
      );
    }
    throw new DashboardAiProviderError("Miko could not finish this response.");
  } catch (error) {
    if (error instanceof DashboardAiProviderError) throw error;
    if (controller.signal.aborted) {
      if (signal?.aborted) throw new DashboardAiProviderError("The Miko response was cancelled.", 499);
      throw new DashboardAiProviderError("Gemini took too long to respond.", 504);
    }
    if (error instanceof ApiError) throw mapApiError(error);
    throw new DashboardAiProviderError("Gemini is unavailable.");
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}
