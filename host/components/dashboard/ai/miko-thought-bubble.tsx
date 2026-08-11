"use client";

import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import styles from "@/components/dashboard/ai/dashboard-ai-pet.module.css";

export function MikoThoughtBubble({
  message,
  label,
  tone,
  active,
  announce,
  reducedMotion,
  onDismiss,
}: {
  message: string | null;
  label: string;
  tone: "neutral" | "active" | "success" | "danger";
  active: boolean;
  announce: boolean;
  reducedMotion: boolean | null;
  onDismiss: () => void;
}) {
  return (
    <AnimatePresence initial={false} mode="popLayout">
      {message ? (
        <motion.div
          key="miko-thought-bubble"
          className={styles.thoughtBubble}
          data-tone={tone}
          data-active={active ? "true" : "false"}
          role="status"
          aria-live={announce ? "polite" : "off"}
          initial={reducedMotion ? false : { opacity: 0, y: 4, scale: 0.96, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 2, scale: 0.98, filter: "blur(4px)" }}
          transition={reducedMotion
            ? { duration: 0 }
            : { type: "spring", duration: 0.3, bounce: 0 }}
        >
          <span className={styles.thoughtContent}>
            <span className={styles.thoughtLabel}>
              <i aria-hidden="true" />
              {label}
            </span>
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={message}
                className={styles.thoughtText}
                initial={reducedMotion ? false : { opacity: 0, y: 3, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -2, filter: "blur(4px)" }}
                transition={reducedMotion
                  ? { duration: 0 }
                  : { type: "spring", duration: 0.3, bounce: 0 }}
              >
                {message}
              </motion.span>
            </AnimatePresence>
          </span>
          <button
            type="button"
            className={styles.thoughtDismiss}
            aria-label="Dismiss Miko status"
            onClick={onDismiss}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
