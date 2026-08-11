export type MikoThoughtPhase =
  | "idle"
  | "preparing"
  | "reasoning"
  | "tool"
  | "answering"
  | "complete"
  | "proposal"
  | "cancelled"
  | "error"
  | "session_expiry";

export type MikoThoughtTone = "neutral" | "active" | "success" | "danger";

export type MikoThoughtState = {
  phase: MikoThoughtPhase;
  runId: number;
  summary: string;
  toolMessage: string | null;
};

export type MikoThoughtAction =
  | { type: "start" }
  | { type: "thought_delta"; delta: string }
  | { type: "tool_status"; message: string }
  | { type: "text_delta" }
  | { type: "message_complete" }
  | { type: "proposal" }
  | { type: "cancel" }
  | { type: "error" }
  | { type: "session_expiry" };

export type MikoThoughtPresentation = {
  label: string;
  fallbackMessage: string | null;
  tone: MikoThoughtTone;
  active: boolean;
  terminal: boolean;
  autoDismissMs: number | null;
};

const MAX_SUMMARY_CHARACTERS = 2_400;
const MAX_BUBBLE_SEGMENTS = 4;
const MAX_BUBBLE_SEGMENT_CHARACTERS = 220;

export const initialMikoThoughtState: MikoThoughtState = {
  phase: "idle",
  runId: 0,
  summary: "",
  toolMessage: null,
};

function appendSummary(current: string, delta: string): string {
  const next = `${current}${delta}`;
  return next.length <= MAX_SUMMARY_CHARACTERS
    ? next
    : next.slice(next.length - MAX_SUMMARY_CHARACTERS);
}

export function mikoThoughtReducer(
  state: MikoThoughtState,
  action: MikoThoughtAction,
): MikoThoughtState {
  if (action.type === "start") {
    return { phase: "preparing", runId: state.runId + 1, summary: "", toolMessage: null };
  }
  if (action.type === "thought_delta") {
    if (!action.delta) return state;
    return {
      ...state,
      phase: "reasoning",
      summary: appendSummary(state.summary, action.delta),
      toolMessage: null,
    };
  }
  if (action.type === "tool_status") {
    return { ...state, phase: "tool", toolMessage: action.message };
  }
  if (action.type === "text_delta") {
    return { ...state, phase: "answering", toolMessage: null };
  }
  if (action.type === "message_complete") {
    return { ...state, phase: "complete", toolMessage: null };
  }
  if (action.type === "proposal") {
    return { ...state, phase: "proposal", toolMessage: null };
  }
  if (action.type === "cancel") {
    return { ...state, phase: "cancelled", toolMessage: null };
  }
  if (action.type === "session_expiry") {
    return { ...state, phase: "session_expiry", toolMessage: null };
  }
  return { ...state, phase: "error", toolMessage: null };
}

export function mikoThoughtPresentation(state: MikoThoughtState): MikoThoughtPresentation {
  if (state.phase === "preparing") {
    return {
      label: "Reading the request",
      fallbackMessage: "Reading this Page and mapping your request…",
      tone: "active",
      active: true,
      terminal: false,
      autoDismissMs: null,
    };
  }
  if (state.phase === "reasoning") {
    return {
      label: "Reasoning summary",
      fallbackMessage: "Checking the Page structure, scope, and safest next step…",
      tone: "active",
      active: true,
      terminal: false,
      autoDismissMs: null,
    };
  }
  if (state.phase === "tool") {
    return {
      label: "Using Page context",
      fallbackMessage: state.toolMessage ?? "Checking the current Page…",
      tone: "active",
      active: true,
      terminal: false,
      autoDismissMs: null,
    };
  }
  if (state.phase === "answering") {
    return {
      label: "Writing the response",
      fallbackMessage: "The checks are complete. I’m shaping the answer now…",
      tone: "active",
      active: true,
      terminal: false,
      autoDismissMs: null,
    };
  }
  if (state.phase === "complete") {
    return {
      label: "Response ready",
      fallbackMessage: "Your reply is ready. Open Miko to read it.",
      tone: "success",
      active: false,
      terminal: true,
      autoDismissMs: 6_000,
    };
  }
  if (state.phase === "proposal") {
    return {
      label: "Review ready",
      fallbackMessage: "Your proposed changes are ready for review.",
      tone: "success",
      active: false,
      terminal: true,
      autoDismissMs: null,
    };
  }
  if (state.phase === "cancelled") {
    return {
      label: "Response stopped",
      fallbackMessage: "Stopped. No changes were applied.",
      tone: "neutral",
      active: false,
      terminal: true,
      autoDismissMs: 5_000,
    };
  }
  if (state.phase === "session_expiry") {
    return {
      label: "Sign-in required",
      fallbackMessage: "Your session expired. Open Miko to sign in again.",
      tone: "danger",
      active: false,
      terminal: true,
      autoDismissMs: null,
    };
  }
  if (state.phase === "error") {
    return {
      label: "Response interrupted",
      fallbackMessage: "I hit a snag. Open Miko for the details.",
      tone: "danger",
      active: false,
      terminal: true,
      autoDismissMs: null,
    };
  }
  return {
    label: "Ready when you are",
    fallbackMessage: null,
    tone: "neutral",
    active: false,
    terminal: false,
    autoDismissMs: null,
  };
}

export function cleanThoughtSummary(value: string): string {
  return value
    .replace(/```[\s\S]*?```/g, "")
    .replace(/^\s{0,3}#{1,6}\s+(.+?)\s*$/gm, "$1. ")
    .replace(/^\s*\*\*([^*\n]+)\*\*\s*$/gm, "$1. ")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/\*\*|__|`/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function truncateSegment(value: string): string {
  if (value.length <= MAX_BUBBLE_SEGMENT_CHARACTERS) return value;
  const clipped = value.slice(0, MAX_BUBBLE_SEGMENT_CHARACTERS - 1);
  const wordBoundary = clipped.lastIndexOf(" ");
  return `${clipped.slice(0, Math.max(wordBoundary, 120)).trim()}…`;
}

export function segmentThoughtSummary(value: string): string[] {
  const cleaned = value
    .replace(/```[\s\S]*?```/g, "")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/\*\*|__|`/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
  if (!cleaned) return [];
  return cleaned
    .split(/\n+|(?<=[.!?])\s+/)
    .map((segment) => segment.trim())
    .filter((segment) => /[.!?]$/.test(segment))
    .map((segment) => truncateSegment(segment.trim()))
    .filter((segment) => segment.length >= 16)
    .slice(-MAX_BUBBLE_SEGMENTS);
}
