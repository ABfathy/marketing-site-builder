import { NextResponse } from "next/server";
import { readDashboardSession } from "@/lib/auth/session";
import { dashboardResponseHeaders } from "@/lib/dashboard/response";
import { getDashboardAiEnvironment } from "@/lib/dashboard/ai/environment";
import { loadDashboardAiAuthorizedContext, DashboardAiContextError } from "@/lib/dashboard/ai/context.server";
import { buildDashboardAiPrompt, DashboardAiPromptError } from "@/lib/dashboard/ai/prompt";
import { generateDashboardAiTurn, DashboardAiProviderError } from "@/lib/dashboard/ai/provider";
import {
  assertDashboardAiProposalScope,
  validateDashboardAiCandidate,
  DashboardAiProposalValidationError,
} from "@/lib/dashboard/ai/proposal";
import { consumeDashboardAiRateLimit } from "@/lib/dashboard/ai/rate-limit";
import { executeDashboardAiReadTool } from "@/lib/dashboard/ai/tool-runtime.server";
import {
  dashboardAiOriginAllowed,
  readDashboardAiChatRequest,
  DashboardAiRequestError,
} from "@/lib/dashboard/ai/request";
import type { DashboardAiStreamEvent } from "@/lib/dashboard/ai/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message: string, status: number, headers?: HeadersInit) {
  return NextResponse.json(
    { error: { message } },
    { status, headers: { ...dashboardResponseHeaders(), ...headers } },
  );
}

function safeStreamError(error: unknown): string {
  if (error instanceof DashboardAiProviderError) return error.message;
  if (error instanceof DashboardAiProposalValidationError) {
    console.warn("[dashboard-ai] Rejected provider proposal:", error.message);
    return "Miko returned a proposal that is not safe to apply. Try regenerating it.";
  }
  return "Miko could not finish this response.";
}

export async function POST(request: Request) {
  let environment;
  try {
    environment = getDashboardAiEnvironment();
  } catch {
    return jsonError("Dashboard AI configuration is invalid.", 503);
  }
  if (!environment.enabled) return jsonError("Dashboard AI is not enabled.", 404);
  if (!dashboardAiOriginAllowed(request)) return jsonError("Invalid request origin.", 403);

  try {
    const [session, input] = await Promise.all([readDashboardSession(), readDashboardAiChatRequest(request)]);
    if (!session) return jsonError("Authentication required.", 401);
    if (!environment.project) return jsonError("The Google Cloud project is not configured.", 503);

    const context = await loadDashboardAiAuthorizedContext({ input, session, signal: request.signal });
    const rateLimit = consumeDashboardAiRateLimit(context.editor.currentUserId);
    if (!rateLimit.allowed) {
      return jsonError("Too many AI requests. Try again shortly.", 429, {
        "Retry-After": String(rateLimit.retryAfterSeconds),
      });
    }
    const prompt = buildDashboardAiPrompt(input, context);
    const encoder = new TextEncoder();
    const generationController = new AbortController();
    const abortGeneration = () => generationController.abort(request.signal.reason);
    request.signal.addEventListener("abort", abortGeneration, { once: true });
    let streamClosed = false;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = (event: DashboardAiStreamEvent) => {
          if (!streamClosed) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        };
        const close = () => {
          if (streamClosed) return;
          streamClosed = true;
          request.signal.removeEventListener("abort", abortGeneration);
          controller.close();
        };

        void generateDashboardAiTurn({
          prompt,
          environment,
          signal: generationController.signal,
          onThoughtDelta: (delta) => send({ type: "thought_delta", delta }),
          onTextDelta: (delta) => send({ type: "text_delta", delta }),
          executeReadTool: async (call) => {
            send({
              type: "tool_status",
              tool: call.name,
              message: call.name === "audit_page" ? "Auditing this Page…" : "Searching Site media…",
            });
            return executeDashboardAiReadTool(call, { input, context });
          },
        }).then((turn) => {
          if (turn.kind === "message") {
            send({ type: "message_complete", message: turn.message });
          } else {
            const proposal = validateDashboardAiCandidate(turn.candidate, {
              pageDocumentId: context.editor.documentId,
              locale: input.target.locale,
              snapshot: input.snapshot,
              authoritativeEditRevision: input.snapshot.pageServerRevision,
              authoritativeRegionVersions: input.snapshot.pageRegionVersions,
              mediaAssets: context.mediaAssets,
            });
            assertDashboardAiProposalScope(proposal, input);
            send({ type: "proposal", message: proposal.explanation, proposal });
          }
          send({ type: "done" });
          close();
        }).catch((error) => {
          if (!generationController.signal.aborted) {
            send({ type: "error", message: safeStreamError(error) });
            send({ type: "done" });
          }
          close();
        });
      },
      cancel() {
        streamClosed = true;
        request.signal.removeEventListener("abort", abortGeneration);
        generationController.abort("client-cancelled");
      },
    });
    return new Response(stream, {
      status: 200,
      headers: dashboardResponseHeaders("application/x-ndjson; charset=utf-8"),
    });
  } catch (error) {
    if (error instanceof DashboardAiRequestError
      || error instanceof DashboardAiContextError
      || error instanceof DashboardAiProviderError) {
      return jsonError(error.message, error.status);
    }
    if (error instanceof DashboardAiPromptError) return jsonError(error.message, 413);
    return jsonError("Unable to start a Miko response.", 500);
  }
}
