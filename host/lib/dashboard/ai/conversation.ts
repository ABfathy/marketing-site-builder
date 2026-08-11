import type { DashboardAiConversationMessage } from "@/lib/dashboard/ai/types";

export const DASHBOARD_AI_MAX_BRIEF_CHARACTERS = 4_000;
export const DASHBOARD_AI_MAX_CONVERSATION_MESSAGES = 20;
export const DASHBOARD_AI_MAX_CONVERSATION_MESSAGE_CHARACTERS = 8_000;
export const DASHBOARD_AI_MAX_CONVERSATION_CHARACTERS = 48_000;

const HISTORY_TRUNCATION_MARKER = "\n\n[Middle of this message omitted from conversation history.]\n\n";

function compactMessageContent(content: string): string {
  const trimmed = content.trim();
  if (trimmed.length <= DASHBOARD_AI_MAX_CONVERSATION_MESSAGE_CHARACTERS) return trimmed;

  const available = DASHBOARD_AI_MAX_CONVERSATION_MESSAGE_CHARACTERS - HISTORY_TRUNCATION_MARKER.length;
  const headLength = Math.ceil(available * 0.65);
  const tailLength = available - headLength;
  return `${trimmed.slice(0, headLength)}${HISTORY_TRUNCATION_MARKER}${trimmed.slice(-tailLength)}`;
}

/**
 * Keeps the most recent conversation context within the server's limits.
 * Full messages can remain in the UI; this bounded copy is what should be sent
 * in the next model request.
 */
export function boundDashboardAiConversation(
  messages: DashboardAiConversationMessage[],
): DashboardAiConversationMessage[] {
  const bounded: DashboardAiConversationMessage[] = [];
  let totalCharacters = 0;

  for (let index = messages.length - 1; index >= 0 && bounded.length < DASHBOARD_AI_MAX_CONVERSATION_MESSAGES; index -= 1) {
    const message = messages[index];
    const content = compactMessageContent(message.content);
    if (!content) continue;
    if (totalCharacters + content.length > DASHBOARD_AI_MAX_CONVERSATION_CHARACTERS) break;
    bounded.push({ role: message.role, content });
    totalCharacters += content.length;
  }

  return bounded.reverse();
}
