"use client";

import { diffWordsWithSpace, type Change } from "diff";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  FileDiff,
  LoaderCircle,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useMemo } from "react";
import {
  buildDashboardAiProposalDiff,
  dashboardAiProposalValidationIssues,
} from "@/lib/dashboard/ai/proposal";
import type { DashboardAiPageSnapshot, DashboardAiProposal } from "@/lib/dashboard/ai/types";
import styles from "@/components/dashboard/editor/page-editor.module.css";

function prettyValue(value: string): { text: string; structured: boolean } {
  try {
    const parsed = JSON.parse(value);
    if (parsed && typeof parsed === "object") {
      return { text: JSON.stringify(parsed, null, 2), structured: true };
    }
  } catch {
    // Plain copy is intentionally displayed as copy, not code.
  }
  return { text: value, structured: false };
}

function DiffText({ parts, side }: { parts: Change[]; side: "before" | "after" }) {
  return (
    <p className={styles.aiDiffCopy}>
      {parts.flatMap((part, index) => {
        if ((side === "before" && part.added) || (side === "after" && part.removed)) return [];
        const changed = side === "before" ? part.removed : part.added;
        return [
          <mark
            key={`${side}-${index}`}
            className={changed ? styles.aiDiffChanged : styles.aiDiffUnchanged}
            data-side={side}
          >
            {part.value}
          </mark>,
        ];
      })}
    </p>
  );
}

function ValuePair({ before, after }: { before: string; after: string }) {
  const beforeValue = prettyValue(before);
  const afterValue = prettyValue(after);
  const structured = beforeValue.structured || afterValue.structured;
  const parts = useMemo(
    () => structured ? [] : diffWordsWithSpace(beforeValue.text, afterValue.text),
    [afterValue.text, beforeValue.text, structured],
  );

  return (
    <div className={styles.aiDiffPair}>
      <div className={styles.aiDiffValue} data-side="before">
        <span>Before</span>
        {structured
          ? <pre>{beforeValue.text}</pre>
          : <DiffText parts={parts} side="before" />}
      </div>
      <ArrowRight className={styles.aiDiffArrow} size={16} aria-hidden="true" />
      <div className={styles.aiDiffValue} data-side="after">
        <span>After</span>
        {structured
          ? <pre>{afterValue.text}</pre>
          : <DiffText parts={parts} side="after" />}
      </div>
    </div>
  );
}

export function EditorAiChanges({
  proposal,
  proposalSnapshot,
  staleMessage,
  status,
  actionError,
  undoAvailable,
  onApply,
  onDiscard,
  onUndo,
}: {
  proposal: DashboardAiProposal | null;
  proposalSnapshot: DashboardAiPageSnapshot | null;
  staleMessage: string | null;
  status: "ready" | "applying" | "saved";
  actionError: string | null;
  undoAvailable: boolean;
  onApply: () => void;
  onDiscard: () => void;
  onUndo: () => void;
}) {
  const diffs = useMemo(
    () => proposal && proposalSnapshot ? buildDashboardAiProposalDiff(proposalSnapshot, proposal) : [],
    [proposal, proposalSnapshot],
  );
  const validationIssues = useMemo(
    () => proposal && proposalSnapshot ? dashboardAiProposalValidationIssues(proposalSnapshot, proposal) : [],
    [proposal, proposalSnapshot],
  );
  const blocking = Boolean(staleMessage || proposal?.warnings.some((warning) => warning.blocking) || validationIssues.length);

  if (!proposal || !proposalSnapshot) {
    return (
      <section className={styles.aiChangesEmpty} aria-labelledby="miko-changes-empty-title">
        <span className={styles.aiChangesEmptyIcon}><FileDiff size={24} aria-hidden="true" /></span>
        <p className={styles.panelEyebrow}>Miko review</p>
        <h2 id="miko-changes-empty-title">No changes waiting</h2>
        <p>Ask Miko an explicit editing request. Questions and conversation will stay in chat without altering this Page.</p>
      </section>
    );
  }

  const warnings = [
    ...proposal.warnings,
    ...validationIssues.map((issue) => ({ message: issue.message, blocking: true })),
  ];

  return (
    <section className={styles.aiChanges} aria-labelledby="miko-changes-title">
      <header className={styles.aiChangesHeader}>
        <div>
          <p className={styles.panelEyebrow}>Miko proposal · {proposal.base.locale.toUpperCase()}</p>
          <h2 id="miko-changes-title">{proposal.summary}</h2>
          <p>{proposal.explanation}</p>
        </div>
        <span className={styles.aiChangeCount}>{diffs.length} {diffs.length === 1 ? "change" : "changes"}</span>
      </header>

      {staleMessage ? (
        <div className={styles.aiChangesAlert} data-blocking="true" role="alert">
          <AlertTriangle size={17} aria-hidden="true" />
          <div><strong>Proposal is out of date</strong><span>{staleMessage}</span></div>
        </div>
      ) : null}
      {actionError ? (
        <div className={styles.aiChangesAlert} data-blocking="true" role="alert">
          <AlertTriangle size={17} aria-hidden="true" />
          <div><strong>Could not complete the action</strong><span>{actionError}</span></div>
        </div>
      ) : null}
      {warnings.map((warning, index) => (
        <div key={`${warning.message}-${index}`} className={styles.aiChangesAlert} data-blocking={warning.blocking ? "true" : "false"}>
          <AlertTriangle size={17} aria-hidden="true" />
          <div><strong>{warning.blocking ? "Needs attention" : "Review note"}</strong><span>{warning.message}</span></div>
        </div>
      ))}

      <div className={styles.aiDiffList}>
        {diffs.map((diff, index) => (
          <article className={styles.aiDiffCard} key={`${diff.operationIndex}-${diff.label}-${index}`}>
            <div className={styles.aiDiffCardTitle}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <h3>{diff.label}</h3>
            </div>
            <ValuePair before={diff.before} after={diff.after} />
          </article>
        ))}
      </div>

      <footer className={styles.aiChangesActions}>
        <div className={styles.aiChangesStatus} aria-live="polite">
          {status === "saved" ? <><Check size={15} aria-hidden="true" />Draft saved</> : blocking ? "Resolve the notes or regenerate before applying." : "Nothing changes until you approve."}
        </div>
        <div>
          {undoAvailable ? (
            <button type="button" className={styles.aiSecondaryAction} onClick={onUndo} disabled={status === "applying"}>
              <RotateCcw size={16} aria-hidden="true" />Undo saved draft
            </button>
          ) : (
            <button type="button" className={styles.aiSecondaryAction} onClick={onDiscard} disabled={status === "applying"}>
              <Trash2 size={16} aria-hidden="true" />Discard proposal
            </button>
          )}
          <button type="button" className={styles.aiPrimaryAction} onClick={onApply} disabled={blocking || status !== "ready"}>
            {status === "applying" ? <LoaderCircle className={styles.aiSpin} size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
            {status === "applying" ? "Applying…" : status === "saved" ? "Applied" : "Apply & save draft"}
          </button>
        </div>
      </footer>
    </section>
  );
}
