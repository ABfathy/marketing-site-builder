"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  ChevronRight,
  Crosshair,
  FileDiff,
  X,
} from "lucide-react";
import { useEffect, useMemo, useReducer, useRef, useState, type CSSProperties } from "react";
import { useStickToBottomContext } from "use-stick-to-bottom";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInputSubmit } from "@/components/ai-elements/prompt-input";
import { MikoSprite } from "@/components/dashboard/ai/miko-sprite";
import { MikoThoughtBubble } from "@/components/dashboard/ai/miko-thought-bubble";
import { Textarea } from "@/components/ui/textarea";
import styles from "@/components/dashboard/ai/dashboard-ai-pet.module.css";
import type {
  DashboardAiConversationMessage,
  DashboardAiPageSnapshot,
  DashboardAiProposal,
  DashboardAiScope,
  DashboardAiStreamEvent,
} from "@/lib/dashboard/ai/types";
import { getBlockMetadata } from "@/lib/blocks/metadata";
import {
  readMikoTuckedPreference,
  writeMikoTuckedPreference,
} from "@/lib/dashboard/ai/miko-preferences";
import {
  boundDashboardAiConversation,
  DASHBOARD_AI_MAX_BRIEF_CHARACTERS,
  DASHBOARD_AI_MAX_CONVERSATION_MESSAGES,
} from "@/lib/dashboard/ai/conversation";
import {
  initialMikoThoughtState,
  mikoThoughtPresentation,
  mikoThoughtReducer,
  segmentThoughtSummary,
  type MikoThoughtState,
} from "@/lib/dashboard/ai/thought-state";
import type { EditorRegionId } from "@/lib/site/editor-region";
import type { SiteLocale } from "@/lib/site/locale";

type PetState = "idle" | "thinking" | "proposal_ready" | "error" | "session_expiry";
type Position = { x: number; y: number };

function MikoConversationAutoScroll({ isStreaming, streamingText }: { isStreaming: boolean; streamingText: string }) {
  const { scrollToBottom } = useStickToBottomContext();
  const wasStreaming = useRef(false);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isStreaming) {
      wasStreaming.current = false;
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      return;
    }

    if (!wasStreaming.current) {
      wasStreaming.current = true;
      void scrollToBottom({ animation: "smooth" });
      return;
    }

    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = null;
      void scrollToBottom({ animation: "smooth", preserveScrollPosition: true });
    });

    return () => {
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    };
  }, [isStreaming, scrollToBottom, streamingText]);

  return null;
}

const PET_SIZE = 80;
const VIEWPORT_MARGIN = 12;
const TUCK_CONTROL_GUTTER = 48;
const PET_HORIZONTAL_MARGIN = VIEWPORT_MARGIN + TUCK_CONTROL_GUTTER;
const TUCKED_VISIBLE_WIDTH = 52;

function clampPosition(position: Position): Position {
  if (typeof window === "undefined") return position;
  const absoluteMaxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - PET_SIZE - VIEWPORT_MARGIN);
  const minX = Math.min(PET_HORIZONTAL_MARGIN, absoluteMaxX);
  const maxX = Math.max(minX, window.innerWidth - PET_SIZE - PET_HORIZONTAL_MARGIN);
  return {
    x: Math.min(Math.max(minX, position.x), maxX),
    y: Math.min(Math.max(VIEWPORT_MARGIN, position.y), Math.max(VIEWPORT_MARGIN, window.innerHeight - PET_SIZE - VIEWPORT_MARGIN)),
  };
}

function initialPosition(): Position {
  if (typeof window === "undefined") return { x: 24, y: 24 };
  return clampPosition({ x: window.innerWidth - PET_SIZE - PET_HORIZONTAL_MARGIN, y: window.innerHeight - 112 });
}

function petStateFor(thought: MikoThoughtState, proposal: DashboardAiProposal | null): PetState {
  if (thought.phase === "session_expiry") return "session_expiry";
  if (thought.phase === "error") return "error";
  if (mikoThoughtPresentation(thought).active) return "thinking";
  if (thought.phase === "proposal" || proposal) return "proposal_ready";
  return "idle";
}

function isStreamEvent(value: unknown): value is DashboardAiStreamEvent {
  if (!value || typeof value !== "object" || !("type" in value)) return false;
  const event = value as Record<string, unknown>;
  if (event.type === "thought_delta" || event.type === "text_delta") return typeof event.delta === "string";
  if (event.type === "tool_status") return typeof event.tool === "string" && typeof event.message === "string";
  if (event.type === "message_complete" || event.type === "error") return typeof event.message === "string";
  if (event.type === "proposal") return typeof event.message === "string" && Boolean(event.proposal);
  return event.type === "done";
}

function selectedRegionLabel(region: EditorRegionId | null, snapshot: DashboardAiPageSnapshot): string | null {
  if (!region) return null;
  if (region.kind === "page-settings") return "Page settings";
  if (region.kind === "site-header") return "Site header";
  if (region.kind === "site-footer") return "Site footer";
  const section = snapshot.sections[region.sectionIndex];
  const sectionLabel = getBlockMetadata(section?.__component)?.label ?? `Section ${region.sectionIndex + 1}`;
  return region.kind === "content-item" ? `${sectionLabel} · item ${region.itemIndex + 1}` : sectionLabel;
}

export function DashboardAiPet({
  organizationSlug,
  siteSlug,
  pageDocumentId,
  locale,
  snapshot,
  getCurrentSnapshot,
  selectedRegion,
  disabled,
  proposal,
  onProposal,
  onOpenChanges,
}: {
  organizationSlug: string;
  siteSlug: string;
  pageDocumentId: string;
  locale: SiteLocale;
  snapshot: DashboardAiPageSnapshot;
  getCurrentSnapshot: () => DashboardAiPageSnapshot;
  selectedRegion: EditorRegionId | null;
  disabled: boolean;
  proposal: DashboardAiProposal | null;
  onProposal: (proposal: DashboardAiProposal, snapshot: DashboardAiPageSnapshot) => void;
  onOpenChanges: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const petButtonRef = useRef<HTMLButtonElement>(null);
  const tuckedButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const openRef = useRef(false);
  const viewportRef = useRef({ width: 0, height: 0 });
  const positionRef = useRef<Position>({ x: 24, y: 24 });
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; origin: Position; moved: boolean } | null>(null);
  const [position, setPosition] = useState<Position>({ x: 24, y: 24 });
  const [viewport, setViewport] = useState({ width: 1024, height: 920 });
  const [open, setOpen] = useState(false);
  const [tucked, setTucked] = useState(false);
  const [preferenceReady, setPreferenceReady] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [brief, setBrief] = useState("");
  const [conversation, setConversation] = useState<DashboardAiConversationMessage[]>([]);
  const [streamingText, setStreamingText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dismissedThought, setDismissedThought] = useState<string | null>(null);
  const [rotationOffset, setRotationOffset] = useState(0);
  const [thought, dispatchThought] = useReducer(mikoThoughtReducer, initialMikoThoughtState);

  const thoughtPresentation = mikoThoughtPresentation(thought);
  const petState = petStateFor(thought, proposal);
  const summarySegments = useMemo(() => segmentThoughtSummary(thought.summary), [thought.summary]);
  const rotatedSummary = summarySegments.length
    ? summarySegments[(summarySegments.length - 1 + rotationOffset) % summarySegments.length]
    : null;
  const isWelcome = thought.runId === 0 && conversation.length === 0;
  const thoughtMessage = isWelcome
    ? "Ask about this Page, or tell me exactly what to change."
    : thought.phase === "reasoning" && rotatedSummary
      ? rotatedSummary
      : thoughtPresentation.fallbackMessage;
  const thoughtKey = isWelcome ? "welcome" : thought.runId > 0 && thoughtMessage ? `run-${thought.runId}` : null;
  const panelBelow = position.y + PET_SIZE / 2 <= viewport.height / 2;
  const panelFromLeft = position.x + PET_SIZE / 2 <= viewport.width / 2;
  const displayedPosition = tucked
    ? { x: Math.max(0, viewport.width - TUCKED_VISIBLE_WIDTH), y: position.y }
    : position;
  const [scope, setScope] = useState<DashboardAiScope>("selected_region");
  const editableSelection = Boolean(selectedRegion
    && selectedRegion.kind !== "site-header"
    && selectedRegion.kind !== "site-footer");
  const effectiveScope: DashboardAiScope = scope === "selected_region" && editableSelection
    ? "selected_region"
    : "whole_page";
  const contextLabel = selectedRegionLabel(selectedRegion, snapshot);

  useEffect(() => {
    viewportRef.current = { width: window.innerWidth, height: window.innerHeight };
    setViewport(viewportRef.current);
    const next = initialPosition();
    let savedTucked = false;
    try {
      savedTucked = readMikoTuckedPreference(window.localStorage);
    } catch {
      // Browser privacy modes can deny access to the localStorage object itself.
    }
    positionRef.current = next;
    renderPosition(next);
    const frame = window.requestAnimationFrame(() => {
      setPosition(next);
      setTucked(savedTucked);
      setPreferenceReady(true);
    });
    const onResize = () => {
      const previousViewport = viewportRef.current;
      const current = positionRef.current;
      const rightGap = previousViewport.width - PET_SIZE - current.x;
      const bottomGap = previousViewport.height - PET_SIZE - current.y;
      const clamped = clampPosition({
        x: current.x > previousViewport.width / 2 ? window.innerWidth - PET_SIZE - rightGap : current.x,
        y: current.y > previousViewport.height / 2 ? window.innerHeight - PET_SIZE - bottomGap : current.y,
      });
      viewportRef.current = { width: window.innerWidth, height: window.innerHeight };
      setViewport(viewportRef.current);
      positionRef.current = clamped;
      setPosition(clamped);
    };
    window.addEventListener("resize", onResize);
    return () => {
      abortRef.current?.abort();
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => closeButtonRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (tucked || open || thought.phase !== "reasoning" || summarySegments.length < 2 || thoughtKey === dismissedThought) return;
    const interval = window.setInterval(() => {
      setRotationOffset((current) => (current + 1) % summarySegments.length);
    }, 3_600);
    return () => window.clearInterval(interval);
  }, [dismissedThought, open, summarySegments.length, thought.phase, thoughtKey, tucked]);

  useEffect(() => {
    if (tucked || open || !thoughtKey || thoughtKey === dismissedThought || !thoughtPresentation.autoDismissMs) return;
    const timeout = window.setTimeout(() => setDismissedThought(thoughtKey), thoughtPresentation.autoDismissMs);
    return () => window.clearTimeout(timeout);
  }, [dismissedThought, open, thoughtKey, thoughtPresentation.autoDismissMs, tucked]);

  function renderPosition(next: Position) {
    const clamped = clampPosition(next);
    positionRef.current = clamped;
    if (rootRef.current) {
      rootRef.current.style.transform = `translate3d(${clamped.x}px, ${clamped.y}px, 0)`;
      rootRef.current.style.setProperty("--miko-x", `${clamped.x}px`);
      rootRef.current.style.setProperty("--miko-y", `${clamped.y}px`);
      rootRef.current.dataset.panelLeft = clamped.x + PET_SIZE / 2 <= window.innerWidth / 2 ? "true" : "false";
      rootRef.current.dataset.panelBelow = clamped.y + PET_SIZE / 2 <= window.innerHeight / 2 ? "true" : "false";
    }
  }

  function closePanel({ restoreFocus = true } = {}) {
    openRef.current = false;
    setOpen(false);
    if (restoreFocus) window.requestAnimationFrame(() => petButtonRef.current?.focus());
  }

  function togglePanel() {
    if (tucked) return;
    const nextOpen = !open;
    if (nextOpen && thoughtKey && (thoughtKey === "welcome" || thoughtPresentation.terminal)) {
      setDismissedThought(thoughtKey);
    }
    openRef.current = nextOpen;
    setOpen(nextOpen);
  }

  function reviewChanges() {
    // The chat floats over the review, so close it before showing the changes.
    closePanel({ restoreFocus: false });
    onOpenChanges();
  }

  function tuckMiko() {
    dragRef.current = null;
    setDragging(false);
    closePanel({ restoreFocus: false });
    try {
      writeMikoTuckedPreference(window.localStorage, true);
    } catch {
      // Tucking still works for this tab when persistent storage is unavailable.
    }
    setTucked(true);
    window.requestAnimationFrame(() => tuckedButtonRef.current?.focus());
  }

  function untuckMiko() {
    try {
      writeMikoTuckedPreference(window.localStorage, false);
    } catch {
      // Untucking still works for this tab when persistent storage is unavailable.
    }
    setTucked(false);
    window.requestAnimationFrame(() => petButtonRef.current?.focus());
  }

  function startDrag(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origin: positionRef.current,
      moved: false,
    };
    setDragging(true);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic clicks and some assistive input paths do not keep an active
      // pointer long enough for capture. The click can still toggle the panel.
    }
  }

  function moveDrag(event: React.PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (Math.hypot(deltaX, deltaY) > 4) drag.moved = true;
    renderPosition({ x: drag.origin.x + deltaX, y: drag.origin.y + deltaY });
  }

  function endDrag(event: React.PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    dragRef.current = null;
    setDragging(false);
    setPosition(positionRef.current);
    if (!drag.moved) togglePanel();
  }

  function keyboardMove(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      togglePanel();
      return;
    }
    const distance = event.shiftKey ? 24 : 8;
    const delta = event.key === "ArrowLeft" ? { x: -distance, y: 0 }
      : event.key === "ArrowRight" ? { x: distance, y: 0 }
        : event.key === "ArrowUp" ? { x: 0, y: -distance }
          : event.key === "ArrowDown" ? { x: 0, y: distance }
            : null;
    if (!delta) return;
    event.preventDefault();
    const next = clampPosition({ x: positionRef.current.x + delta.x, y: positionRef.current.y + delta.y });
    renderPosition(next);
    setPosition(next);
  }

  function stopResponse() {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    setStreamingText("");
    setError(null);
    dispatchThought({ type: "cancel" });
  }

  async function submitBrief() {
    const message = brief.trim();
    if (!message || disabled || isStreaming || petState === "thinking") return;
    const requestSnapshot = structuredClone(getCurrentSnapshot());
    const history = boundDashboardAiConversation(conversation);
    const userMessage: DashboardAiConversationMessage = { role: "user", content: message };
    setConversation((current) => [
      ...current,
      userMessage,
    ].slice(-DASHBOARD_AI_MAX_CONVERSATION_MESSAGES));
    setBrief("");
    setError(null);
    setStreamingText("");
    setRotationOffset(0);
    dispatchThought({ type: "start" });
    setIsStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const runKey = `run-${thought.runId + 1}`;
    let sessionExpired = false;
    let answerStarted = false;
    let completed = false;

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          intent: "edit_page",
          message,
          conversation: history,
          target: { organizationSlug, siteSlug, pageDocumentId, locale },
          snapshot: requestSnapshot,
          selectedRegion,
          scope: effectiveScope,
        }),
      });
      if (!response.ok || !response.body) {
        const payload = await response.json().catch(() => null);
        sessionExpired = response.status === 401;
        throw new Error(payload?.error?.message || "Miko could not start a response.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event: unknown = JSON.parse(line);
          if (!isStreamEvent(event)) continue;
          if (event.type === "thought_delta") {
            setRotationOffset(0);
            dispatchThought({ type: "thought_delta", delta: event.delta });
          } else if (event.type === "text_delta") {
            if (!answerStarted) {
              answerStarted = true;
            }
            dispatchThought({ type: "text_delta" });
            setStreamingText((current) => current + event.delta);
          } else if (event.type === "tool_status") {
            dispatchThought({ type: "tool_status", message: event.message });
          } else if (event.type === "message_complete") {
            completed = true;
            setStreamingText("");
            setConversation((current) => [
              ...current,
              { role: "assistant" as const, content: event.message },
            ].slice(-DASHBOARD_AI_MAX_CONVERSATION_MESSAGES));
            if (openRef.current) setDismissedThought(runKey);
            dispatchThought({ type: "message_complete" });
          } else if (event.type === "proposal") {
            completed = true;
            setStreamingText("");
            setConversation((current) => [
              ...current,
              { role: "assistant" as const, content: event.message },
            ].slice(-DASHBOARD_AI_MAX_CONVERSATION_MESSAGES));
            onProposal(event.proposal, requestSnapshot);
            if (openRef.current) {
              setDismissedThought(runKey);
              reviewChanges();
            }
            dispatchThought({ type: "proposal" });
          } else if (event.type === "error") {
            throw new Error(event.message);
          }
        }
        if (done) break;
      }
      if (!completed && !controller.signal.aborted) throw new Error("Miko's response ended unexpectedly.");
    } catch (cause) {
      if (controller.signal.aborted) return;
      setStreamingText("");
      if (!completed) {
        // The request never got an answer, so hand the text back for a retry
        // instead of leaving it in the history as an unanswered message.
        setConversation((current) => current.filter((entry) => entry !== userMessage));
        setBrief(message);
      }
      setError(cause instanceof Error ? cause.message : "Miko could not finish this response.");
      if (openRef.current) setDismissedThought(runKey);
      dispatchThought({ type: sessionExpired ? "session_expiry" : "error" });
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setIsStreaming(false);
    }
  }

  return (
    <div
      ref={rootRef}
      className={styles.root}
      style={{
        transform: `translate3d(${displayedPosition.x}px, ${displayedPosition.y}px, 0)`,
        "--miko-x": `${position.x}px`,
        "--miko-y": `${position.y}px`,
      } as CSSProperties}
      data-panel-below={panelBelow ? "true" : "false"}
      data-panel-left={panelFromLeft ? "true" : "false"}
      data-dragging={dragging ? "true" : "false"}
      data-ready={preferenceReady ? "true" : "false"}
      data-tucked={tucked ? "true" : "false"}
    >
      <AnimatePresence initial={false}>
        {!tucked && open ? (
          <motion.section
            key="panel"
            id="miko-editor-dialog"
            className={styles.panel}
            role="dialog"
            aria-label="Miko AI assistant"
            aria-describedby="miko-editor-status"
            onKeyDown={(event) => { if (event.key === "Escape") closePanel(); }}
            initial={reducedMotion ? false : { opacity: 0, y: 10, scale: 0.94, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.96, filter: "blur(4px)" }}
            transition={reducedMotion ? { duration: 0 } : { type: "spring", duration: 0.3, bounce: 0 }}
          >
            <header className={styles.header}>
              <div className={styles.headerIdentity}>
                <MikoSprite state={petState} className={styles.headerSprite} />
                <div>
                  <h2 id="miko-editor-title">Miko</h2>
                  <p id="miko-editor-status" aria-live="polite">{thoughtPresentation.label}</p>
                </div>
              </div>

              <div className={styles.scopeBar} aria-label="Miko editing scope">
                <div className={styles.scopeControl} role="group" aria-label="Editing scope">
                  <button
                    type="button"
                    aria-label={`Current selection: ${contextLabel ?? "No selection"}`}
                    aria-pressed={effectiveScope === "selected_region"}
                    disabled={!editableSelection || isStreaming}
                    onClick={() => setScope("selected_region")}
                  >
                    <Crosshair size={16} aria-hidden="true" />
                    <span>{contextLabel ?? "No selection"}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={effectiveScope === "whole_page"}
                    disabled={isStreaming}
                    onClick={() => setScope("whole_page")}
                  >
                    Whole page
                  </button>
                </div>
              </div>

              <div className={styles.headerActions}>
                <button ref={closeButtonRef} type="button" className={styles.iconButton} aria-label="Close Miko" onClick={() => closePanel()}><X size={17} aria-hidden="true" /></button>
              </div>
            </header>

            <Conversation
              className={styles.conversation}
              initial={false}
              data-empty={conversation.length === 0 && !streamingText && !error && !thoughtPresentation.active ? "true" : "false"}
            >
              <MikoConversationAutoScroll isStreaming={isStreaming} streamingText={streamingText} />
              <ConversationContent className={styles.conversationContent}>
                {conversation.map((message, index) => (
                  <Message key={`${message.role}-${index}`} from={message.role} className={styles.aiMessage}>
                    <MessageContent className={styles.aiMessageContent}>
                      <MessageResponse>{message.content}</MessageResponse>
                    </MessageContent>
                  </Message>
                ))}
                {streamingText ? (
                  <Message from="assistant" className={styles.aiMessage}>
                    <MessageContent className={styles.aiMessageContent}>
                      <MessageResponse isAnimating>{streamingText}</MessageResponse>
                      <span className={styles.streamingCursor} aria-hidden="true" />
                    </MessageContent>
                  </Message>
                ) : null}
                {proposal ? (
                  <button type="button" className={styles.reviewChanges} onClick={reviewChanges}>
                    <FileDiff size={17} aria-hidden="true" />
                    <span><strong>{proposal.summary}</strong><small>Review {proposal.operations.length} proposed {proposal.operations.length === 1 ? "operation" : "operations"} in Changes</small></span>
                  </button>
                ) : null}
                {error ? <div className={styles.error} role="alert"><AlertTriangle size={15} aria-hidden="true" /><span>{error}</span></div> : null}
              </ConversationContent>
              <ConversationScrollButton className={styles.scrollButton} aria-label="Scroll to latest message" />
            </Conversation>

            <form
              className={styles.composer}
              onSubmit={(event) => {
                event.preventDefault();
                void submitBrief();
              }}
            >
              <Textarea
                id="dashboard-ai-brief"
                name="dashboard-ai-brief"
                autoComplete="off"
                aria-label="Ask Miko"
                value={brief}
                onChange={(event) => setBrief(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="Ask about this page or request an edit…"
                maxLength={DASHBOARD_AI_MAX_BRIEF_CHARACTERS}
                rows={1}
                disabled={disabled || isStreaming}
              />
              <PromptInputSubmit
                aria-label={isStreaming ? "Stop Miko response" : "Send message"}
                status={isStreaming ? (streamingText ? "streaming" : "submitted") : petState === "error" ? "error" : "ready"}
                onStop={stopResponse}
                disabled={!isStreaming && (!brief.trim() || disabled)}
              />
            </form>
          </motion.section>
        ) : null}
      </AnimatePresence>
      {!tucked ? (
        <MikoThoughtBubble
          message={!open && thoughtKey !== dismissedThought ? thoughtMessage : null}
          label={isWelcome ? "Miko" : thoughtPresentation.label}
          tone={isWelcome ? "neutral" : thoughtPresentation.tone}
          active={!isWelcome && thoughtPresentation.active}
          announce={!isWelcome && thoughtPresentation.terminal}
          reducedMotion={reducedMotion}
          onDismiss={() => {
            if (thoughtKey) setDismissedThought(thoughtKey);
            window.requestAnimationFrame(() => petButtonRef.current?.focus());
          }}
        />
      ) : null}
      <AnimatePresence initial={false} mode="popLayout">
        {tucked ? (
          <motion.button
            key="tucked"
            ref={tuckedButtonRef}
            type="button"
            className={styles.tuckedButton}
            aria-label={`Untuck Miko from the screen edge. ${thoughtPresentation.label}.`}
            onClick={untuckMiko}
            initial={reducedMotion ? false : { opacity: 0, x: 12, filter: "blur(4px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 8, filter: "blur(4px)" }}
            transition={reducedMotion ? { duration: 0 } : { type: "spring", duration: 0.3, bounce: 0 }}
            whileTap={reducedMotion ? undefined : { scale: 0.96 }}
          >
            <span className={styles.tuckedPose} aria-hidden="true" />
          </motion.button>
        ) : (
          <motion.div
            key="untucked"
            className={styles.untuckedLayer}
            initial={reducedMotion ? false : { opacity: 0, x: 8, filter: "blur(4px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 8, filter: "blur(4px)" }}
            transition={reducedMotion ? { duration: 0 } : { type: "spring", duration: 0.3, bounce: 0 }}
          >
            <motion.button
              type="button"
              className={styles.tuckControl}
              aria-label="Tuck Miko into the right screen edge"
              onClick={tuckMiko}
              whileTap={reducedMotion ? undefined : { scale: 0.96 }}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </motion.button>
            <motion.button
              ref={petButtonRef}
              type="button"
              className={styles.petButton}
              data-state={petState}
              data-dragging={dragging ? "true" : "false"}
              aria-label={`${open ? "Close" : "Open"} Miko AI assistant. Use arrow keys to move.`}
              aria-expanded={open}
              aria-haspopup="dialog"
              aria-controls="miko-editor-dialog"
              onPointerDown={startDrag}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onKeyDown={keyboardMove}
              whileTap={reducedMotion ? undefined : { scale: 0.96 }}
            >
              <span className={styles.halo} aria-hidden="true" />
              <MikoSprite state={petState} dragging={dragging} className={styles.petSprite} />
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
