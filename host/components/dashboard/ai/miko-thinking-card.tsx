"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, ScanLine } from "lucide-react";
import styles from "@/components/dashboard/ai/dashboard-ai-pet.module.css";
import {
  cleanThoughtSummary,
  mikoThoughtPresentation,
  type MikoThoughtState,
} from "@/lib/dashboard/ai/thought-state";

export function MikoThinkingCard({
  thought,
  expanded,
  reducedMotion,
  onToggle,
}: {
  thought: MikoThoughtState;
  expanded: boolean;
  reducedMotion: boolean | null;
  onToggle: () => void;
}) {
  const presentation = mikoThoughtPresentation(thought);
  const cardLabel = presentation.terminal ? "Reasoning summary" : presentation.label;
  const summary = cleanThoughtSummary(thought.summary);
  const detail = thought.phase === "tool"
    ? thought.toolMessage ?? presentation.fallbackMessage
    : summary || presentation.fallbackMessage;
  const canToggle = Boolean(summary);

  return (
    <motion.section
      className={styles.thinkingCard}
      data-phase={thought.phase}
      data-tone={presentation.tone}
      aria-label="Miko reasoning summary"
      initial={reducedMotion ? false : { opacity: 0, y: 8, filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={reducedMotion
        ? { duration: 0 }
        : { type: "spring", duration: 0.3, bounce: 0 }}
    >
      <div className={styles.thinkingCardTopline}>
        <span className={styles.thinkingGlyph} aria-hidden="true">
          <ScanLine size={14} />
        </span>
        <div className={styles.thinkingCardIdentity}>
          <span className={styles.thinkingCardLabel} aria-live="polite">
            {cardLabel}
          </span>
          <span className={styles.thinkingRail} data-active={presentation.active ? "true" : "false"} aria-hidden="true">
            <i /><i /><i />
          </span>
        </div>
        {canToggle ? (
          <button
            type="button"
            className={styles.thinkingToggle}
            data-expanded={expanded ? "true" : "false"}
            aria-label={`${expanded ? "Collapse" : "Expand"} reasoning summary`}
            aria-expanded={expanded}
            onClick={onToggle}
          >
            <ChevronDown size={15} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <AnimatePresence initial={false}>
        {(expanded || !canToggle) && detail ? (
          <motion.div
            key="thought-detail"
            className={styles.thinkingCardBody}
            initial={reducedMotion ? false : { opacity: 0, y: 4, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -3, filter: "blur(4px)" }}
            transition={reducedMotion
              ? { duration: 0 }
              : { type: "spring", duration: 0.3, bounce: 0 }}
          >
            <p aria-live="off">{detail}</p>
            {presentation.active ? <span className={styles.thinkingLive}>Live summary</span> : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.section>
  );
}
