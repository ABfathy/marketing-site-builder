import type { Core } from '@strapi/strapi';
import { PAGE_UID, audit } from '../../../utils/dashboard';

export const SCHEDULE_UID = 'api::scheduled-publication.scheduled-publication';
export const ACTIVE_SCHEDULE_STATUSES = ['scheduled', 'processing'] as const;
export const VISIBLE_SCHEDULE_STATUSES = ['scheduled', 'processing', 'failed'] as const;

export type ScheduleStatus = 'scheduled' | 'processing' | 'published' | 'cancelled' | 'failed';

export type ScheduledPublicationView = {
  documentId: string;
  pageDocumentId: string;
  pagePath: string;
  locale: 'en' | 'ar';
  scheduledAt: string;
  timezone: string;
  status: ScheduleStatus;
  attempts: number;
  createdAt?: string | null;
  executedAt?: string | null;
  cancelledAt?: string | null;
  lastError?: string | null;
};

type ScheduleInput = {
  scheduledAt: string;
  timezone: string;
};

type RunnerResult = {
  processed: number;
  published: number;
  failed: number;
};

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Component row ids are storage details, not part of a scheduled page's
 * content. Removing them makes the snapshot safe to apply as a new draft
 * when the worker needs to repair a draft that was changed outside the
 * dashboard.
 */
export function stripComponentIds<T>(value: T): T {
  if (Array.isArray(value)) return value.map((entry) => stripComponentIds(entry)) as T;
  if (!value || typeof value !== 'object') return value;
  const record = value as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(record)
      .filter(([key]) => key !== 'id' && key !== 'documentId')
      .map(([key, entry]) => [key, stripComponentIds(entry)]),
  ) as T;
}

export function buildPageSnapshot(data: Record<string, unknown>): Record<string, unknown> {
  return stripComponentIds(cloneJson(data));
}

export function normalizeScheduleInput(input: unknown, now = new Date()): ScheduleInput {
  const value = input && typeof input === 'object' ? input as Record<string, unknown> : {};
  const scheduledAt = typeof value.scheduledAt === 'string' ? value.scheduledAt.trim() : '';
  const scheduledDate = new Date(scheduledAt);
  if (!scheduledAt || Number.isNaN(scheduledDate.getTime())) {
    throw new Error('Choose a valid publication date and time.');
  }
  if (scheduledDate.getTime() <= now.getTime() + 60_000) {
    throw new Error('Choose a publication time at least one minute in the future.');
  }

  const timezone = typeof value.timezone === 'string' ? value.timezone.trim() : '';
  if (!timezone) throw new Error('A timezone is required.');
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format(now);
  } catch {
    throw new Error('Choose a valid IANA timezone.');
  }

  return { scheduledAt: scheduledDate.toISOString(), timezone };
}

export function scheduleView(value: any | null): ScheduledPublicationView | null {
  if (!value) return null;
  return {
    documentId: String(value.documentId ?? value.id),
    pageDocumentId: String(value.pageDocumentId),
    pagePath: String(value.pagePath ?? '/'),
    locale: value.locale === 'ar' ? 'ar' : 'en',
    scheduledAt: new Date(value.scheduledAt).toISOString(),
    timezone: String(value.timezone ?? 'UTC'),
    status: value.status as ScheduleStatus,
    attempts: Number(value.attempts ?? 0),
    createdAt: value.createdAt ?? null,
    executedAt: value.executedAt ?? null,
    cancelledAt: value.cancelledAt ?? null,
    lastError: value.lastError ?? null,
  };
}

export async function findPageSchedule(
  strapi: Core.Strapi,
  pageDocumentId: string,
  locale: 'en' | 'ar',
  statuses: readonly ScheduleStatus[] = ACTIVE_SCHEDULE_STATUSES,
): Promise<any | null> {
  const records = await strapi.db.query(SCHEDULE_UID).findMany({
    where: {
      pageDocumentId,
      locale,
      status: { $in: [...statuses] },
    },
    orderBy: { scheduledAt: 'asc' },
    limit: 1,
  });
  return records[0] ?? null;
}

export async function findSiteSchedules(
  strapi: Core.Strapi,
  siteDocumentId: string,
  statuses: readonly ScheduleStatus[] = VISIBLE_SCHEDULE_STATUSES,
): Promise<any[]> {
  return strapi.db.query(SCHEDULE_UID).findMany({
    where: {
      siteDocumentId,
      status: { $in: [...statuses] },
    },
    orderBy: { scheduledAt: 'asc' },
    limit: 1000,
  });
}

export async function updateSchedule(strapi: Core.Strapi, id: number, data: Record<string, unknown>): Promise<any> {
  return strapi.db.query(SCHEDULE_UID).update({ where: { id }, data });
}

async function claimScheduledPublication(strapi: Core.Strapi, id: number, now: Date, attempts: number): Promise<any | null> {
  // The status predicate makes overlapping cron invocations safe: only the
  // first worker that sees `scheduled` can claim this row.
  return strapi.db.query(SCHEDULE_UID).update({
    where: { id, status: 'scheduled' },
    data: { status: 'processing', lockedAt: now, attempts, lastError: null },
  });
}

export async function cancelPendingSchedule(
  strapi: Core.Strapi,
  pageDocumentId: string,
  locale: 'en' | 'ar',
  now = new Date(),
): Promise<any | null> {
  const schedule = await findPageSchedule(strapi, pageDocumentId, locale, ['scheduled']);
  if (!schedule) return null;
  return updateSchedule(strapi, schedule.id, {
    status: 'cancelled',
    cancelledAt: now,
    lockedAt: null,
    activeKey: null,
  });
}

async function recoverStaleClaims(strapi: Core.Strapi, now: Date): Promise<void> {
  const staleBefore = new Date(now.getTime() - 10 * 60_000);
  await strapi.db.query(SCHEDULE_UID).update({
    where: { status: 'processing', lockedAt: { $lt: staleBefore } },
    data: { status: 'scheduled', lockedAt: null, lastError: 'Recovered after an interrupted publication attempt.' },
  });
}

async function publishOne(strapi: Core.Strapi, schedule: any, now: Date): Promise<void> {
  const locale = schedule.locale === 'ar' ? 'ar' : 'en';
  const page = await strapi.documents(PAGE_UID).findFirst({
    locale,
    status: 'draft',
    filters: { documentId: schedule.pageDocumentId, site: { documentId: schedule.siteDocumentId } },
    fields: ['documentId', 'updatedAt'],
  });
  if (!page) throw new Error('The scheduled page draft no longer exists in its Site.');

  // The dashboard locks the draft as soon as the snapshot is created. This
  // comparison is a second line of defense for edits made through another
  // CMS client: restore the immutable snapshot before publishing.
  if (
    schedule.draftUpdatedAt &&
    page.updatedAt &&
    new Date(page.updatedAt).getTime() !== new Date(schedule.draftUpdatedAt).getTime()
  ) {
    await strapi.documents(PAGE_UID).update({
      documentId: schedule.pageDocumentId,
      locale,
      status: 'draft',
      data: cloneJson(schedule.snapshot),
    });
  }

  // Deliberately publish only PAGE_UID. The Site shell and related records
  // remain untouched by a scheduled page publication.
  await strapi.documents(PAGE_UID).publish({ documentId: schedule.pageDocumentId, locale });

  try {
    await audit(strapi, {
      action: 'page.published',
      actor: Number(schedule.creatorUserId),
      organization: schedule.organizationDocumentId,
      targetType: 'page',
      targetDocumentId: schedule.pageDocumentId,
      site: schedule.siteDocumentId,
      page: schedule.pageDocumentId,
      metadata: {
        scheduledPublicationId: String(schedule.documentId ?? schedule.id),
        scheduledAt: schedule.scheduledAt,
      },
    });
  } catch (error) {
    strapi.log.warn(`[scheduled-publication] Audit write failed after publishing ${schedule.pageDocumentId}: ${error instanceof Error ? error.message : 'unknown error'}.`);
  }

  await updateSchedule(strapi, schedule.id, {
    status: 'published',
    executedAt: now,
    lockedAt: null,
    activeKey: null,
    lastError: null,
  });
}

export async function runDueScheduledPublications(strapi: Core.Strapi, now = new Date()): Promise<RunnerResult> {
  await recoverStaleClaims(strapi, now);
  const due = await strapi.db.query(SCHEDULE_UID).findMany({
    where: { status: 'scheduled', scheduledAt: { $lte: now } },
    orderBy: { scheduledAt: 'asc' },
    limit: 20,
  });
  const result: RunnerResult = { processed: 0, published: 0, failed: 0 };

  for (const schedule of due) {
    const claimed = await claimScheduledPublication(
      strapi,
      schedule.id,
      now,
      Number(schedule.attempts ?? 0) + 1,
    );
    if (!claimed) continue;
    result.processed += 1;
    try {
      await publishOne(strapi, schedule, now);
      result.published += 1;
    } catch (error) {
      result.failed += 1;
      const message = error instanceof Error ? error.message : 'Unknown publication error.';
      await updateSchedule(strapi, schedule.id, {
        status: 'failed',
        lockedAt: null,
        activeKey: null,
        lastError: message.slice(0, 4000),
      });
      try {
        await audit(strapi, {
          action: 'page.schedule_failed',
          actor: Number(schedule.creatorUserId),
          organization: schedule.organizationDocumentId,
          targetType: 'page',
          targetDocumentId: schedule.pageDocumentId,
          site: schedule.siteDocumentId,
          page: schedule.pageDocumentId,
          metadata: {
            scheduledPublicationId: String(schedule.documentId ?? schedule.id),
            error: message.slice(0, 1000),
          },
        });
      } catch (auditError) {
        strapi.log.warn(`[scheduled-publication] Could not write failure audit event: ${auditError instanceof Error ? auditError.message : 'unknown error'}.`);
      }
      strapi.log.error(`[scheduled-publication] ${schedule.pageDocumentId} failed: ${message}`);
    }
  }

  return result;
}
