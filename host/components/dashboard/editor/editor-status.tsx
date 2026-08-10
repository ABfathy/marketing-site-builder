"use client";

import { CalendarClock, LockKeyhole } from "lucide-react";
import type { DashboardPageSchedule } from "@/lib/dashboard/types";
import type { SiteLocale } from "@/lib/site/locale";
import type { ValidationIssue } from "@/lib/dashboard/editor-validation";
import type { EditorAction } from "@/lib/dashboard/editor/types";
import { SchedulePublishDialog } from "./schedule-publish-dialog";
import { scheduledDateLabel } from "@/lib/dashboard/editor/section-config";
import styles from "./page-editor.module.css";

export function EditorStatus({
  schedule,
  title,
  locale,
  pendingAction,
  scheduleDialogOpen,
  message,
  error,
  validationIssues,
  onOpenSchedule,
  onCloseSchedule,
  onScheduleSubmit,
  ownedLockCount,
  onReleaseLocks,
}: {
  schedule: DashboardPageSchedule | null;
  title: string;
  locale: SiteLocale;
  pendingAction: EditorAction | null;
  scheduleDialogOpen: boolean;
  message: string | null;
  error: string | null;
  validationIssues: ValidationIssue[];
  onOpenSchedule: () => void;
  onCloseSchedule: () => void;
  onScheduleSubmit: (scheduledAt: string, timezone: string) => void;
  ownedLockCount: number;
  onReleaseLocks: () => void;
}) {
  return (
    <>
      {ownedLockCount ? (
        <div className={styles.lockControl} role="status" aria-live="polite">
          <LockKeyhole size={14} aria-hidden="true" />
          <span className={styles.lockCount} aria-label={`${ownedLockCount} editing ${ownedLockCount === 1 ? 'lock' : 'locks'} held`}>
            {ownedLockCount}
          </span>
          <span className={styles.lockControlLabel}>{ownedLockCount === 1 ? 'lock held' : 'locks held'}</span>
          <button type="button" className={styles.lockControlAction} disabled={Boolean(pendingAction)} onClick={onReleaseLocks}>
            Release locks
          </button>
        </div>
      ) : null}
      {schedule ? (
        <div
          className={`${styles.scheduleBanner} ${schedule.status === 'failed' ? styles.scheduleBannerFailed : ''}`}
          role={schedule.status === 'failed' ? 'alert' : 'status'}
        >
          <CalendarClock size={16} aria-hidden="true" />
          <span>
            {schedule.status === 'failed'
              ? `Scheduled publication failed: ${schedule.lastError || 'The worker could not publish this page.'}`
              : schedule.status === 'processing'
                ? 'This page is being published now.'
                : <>Snapshot locked · publishes {scheduledDateLabel(schedule)}.</>}
          </span>
          {schedule.status === 'scheduled' ? (
            <button type="button" className={styles.scheduleBannerAction} onClick={() => onOpenSchedule()}>
              Change time
            </button>
          ) : null}
        </div>
      ) : null}

      <SchedulePublishDialog
        key={`${scheduleDialogOpen ? 'open' : 'closed'}-${schedule?.documentId ?? 'new'}`}
        open={scheduleDialogOpen}
        schedule={schedule?.status === 'scheduled' ? schedule : null}
        pageTitle={title}
        locale={locale}
        pending={pendingAction === 'schedule' || pendingAction === 'reschedule'}
        onClose={() => onCloseSchedule()}
        onSubmit={(scheduledAt, timezone) => void onScheduleSubmit(scheduledAt, timezone)}
      />

      {message || error ? (
        <p
          role={error ? 'alert' : 'status'}
          aria-live="polite"
          className={error ? styles.editorError : styles.editorMessage}
        >
          {error ?? message}
        </p>
      ) : null}
      {validationIssues.length ? (
        <div className={styles.validationSummary} role="alert">
          <strong>Required fields to fix</strong>
          <ul>
            {validationIssues.slice(0, 5).map((issue, index) => (
              <li key={`${issue.path}-${index}`}>{issue.message}</li>
            ))}
          </ul>
          {validationIssues.length > 5 ? (
            <span>+ {validationIssues.length - 5} more</span>
          ) : null}
        </div>
      ) : null}
    </>
  )
}
