import { randomUUID } from 'node:crypto';
import type { Core } from '@strapi/strapi';
import { PAGE_UID, audit } from '../../../utils/dashboard';
import { withLockedDraftRow } from '../../../utils/dashboard-editor';
import { editLockNow } from '../../../utils/dashboard-locks';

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

function scheduleActiveKey(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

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

export async function updateSchedule(
  strapi: Core.Strapi,
  id: number,
  data: Record<string, unknown>,
  expected: Record<string, unknown> = {},
): Promise<any> {
  return strapi.db.query(SCHEDULE_UID).update({ where: { id, ...expected }, data });
}

async function claimScheduledPublication(
  strapi: Core.Strapi,
  id: number,
  expectedActiveKey: string | null,
  now: Date,
  attempts: number,
): Promise<any | null> {
  // The status predicate makes overlapping cron invocations safe: only the
  // first worker that sees `scheduled` can claim this row.
  const workerKey = randomUUID();
  return strapi.db.query(SCHEDULE_UID).update({
    where: { id, status: 'scheduled', activeKey: expectedActiveKey },
    data: { status: 'processing', lockedAt: now, activeKey: workerKey, attempts, lastError: null },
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
  }, {
    status: 'scheduled',
    activeKey: scheduleActiveKey(schedule.activeKey),
  });
}

async function recoverStaleClaims(strapi: Core.Strapi, now: Date): Promise<void> {
  const staleBefore = new Date(now.getTime() - 10 * 60_000);
  const stale = await strapi.db.query(SCHEDULE_UID).findMany({
    where: { status: 'processing', lockedAt: { $lt: staleBefore } },
    select: ['id', 'activeKey'],
    limit: 100,
  });
  for (const schedule of stale) {
    await updateSchedule(strapi, schedule.id, {
      status: 'scheduled',
      lockedAt: null,
      activeKey: randomUUID(),
      lastError: 'Recovered after an interrupted publication attempt.',
    }, {
      status: 'processing',
      activeKey: scheduleActiveKey(schedule.activeKey),
      lockedAt: { $lt: staleBefore },
    });
  }
}

const SCHEDULE_CLAIM_HEARTBEAT_MS = 60_000;

class ScheduledPublicationClaimLostError extends Error {}

function scheduleColumnName(strapi: Core.Strapi, attribute: string): string {
  const metadata = strapi.db.metadata.get(SCHEDULE_UID) as any;
  return metadata.attributes?.[attribute]?.columnName ?? attribute;
}

async function renewScheduledClaim(
  strapi: Core.Strapi,
  schedule: any,
  now: Date,
  trx?: any,
): Promise<boolean> {
  if (trx) {
    const metadata = strapi.db.metadata.get(SCHEDULE_UID) as any;
    const renewed = await strapi.db.getConnection(metadata.tableName)
      .where({
        [scheduleColumnName(strapi, 'id')]: schedule.id,
        [scheduleColumnName(strapi, 'status')]: 'processing',
        [scheduleColumnName(strapi, 'activeKey')]: schedule.activeKey,
      })
      .update({ [scheduleColumnName(strapi, 'lockedAt')]: now })
      .transacting(trx);
    return renewed === 1;
  }
  const renewed = await updateSchedule(strapi, schedule.id, { lockedAt: now }, {
    status: 'processing',
    activeKey: schedule.activeKey,
  });
  return Boolean(renewed);
}

async function publishOne(strapi: Core.Strapi, schedule: any, now: Date): Promise<boolean> {
  const locale = schedule.locale === 'ar' ? 'ar' : 'en';
  let claimLost = false;
  const recordClaimLoss = () => {
    if (!claimLost) {
      strapi.log.warn(`[scheduled-publication] Claim lost for ${schedule.pageDocumentId}; stopping the stale worker.`);
    }
    claimLost = true;
  };
  const requireScheduledClaim = async (trx: any) => {
    if (claimLost) throw new ScheduledPublicationClaimLostError();
    const claimNow = await editLockNow(strapi, undefined, trx);
    if (!await renewScheduledClaim(strapi, schedule, claimNow, trx)) {
      recordClaimLoss();
      throw new ScheduledPublicationClaimLostError();
    }
  };
  let heartbeatTimer: ReturnType<typeof setInterval> | null = setInterval(() => {
    void editLockNow(strapi)
      .then((heartbeatNow) => renewScheduledClaim(strapi, schedule, heartbeatNow))
      .then((renewed) => {
        if (!renewed) recordClaimLoss();
      })
      .catch((error) => {
        strapi.log.warn(`[scheduled-publication] Claim heartbeat failed for ${schedule.pageDocumentId}: ${error instanceof Error ? error.message : 'unknown error'}.`);
      });
  }, SCHEDULE_CLAIM_HEARTBEAT_MS);

  try {
    await withLockedDraftRow(strapi, PAGE_UID, schedule.pageDocumentId, locale, async ({ trx }) => {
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
        schedule.draftUpdatedAt
        && page.updatedAt
        && new Date(page.updatedAt).getTime() !== new Date(schedule.draftUpdatedAt).getTime()
      ) {
        await requireScheduledClaim(trx);
        await strapi.documents(PAGE_UID).update({
          documentId: schedule.pageDocumentId,
          locale,
          status: 'draft',
          __scheduledPublication: true,
          data: cloneJson(schedule.snapshot),
        } as any);
      }

      // Deliberately publish only PAGE_UID. The Site shell and related records
      // remain untouched by a scheduled page publication.
      await requireScheduledClaim(trx);
      await strapi.documents(PAGE_UID).publish({
        documentId: schedule.pageDocumentId,
        locale,
        __scheduledPublication: true,
      } as any);
    });
  } catch (error) {
    if (error instanceof ScheduledPublicationClaimLostError) return false;
    throw error;
  } finally {
    if (heartbeatTimer !== null) clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }

  const published = await updateSchedule(strapi, schedule.id, {
    status: 'published',
    executedAt: now,
    lockedAt: null,
    activeKey: null,
    lastError: null,
  }, {
    status: 'processing',
    activeKey: schedule.activeKey,
  });
  if (!published) {
    strapi.log.warn(`[scheduled-publication] Claim lost before completing ${schedule.pageDocumentId}; leaving terminal state to the active worker.`);
    return false;
  }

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

  return true;
}

export async function runDueScheduledPublications(strapi: Core.Strapi, providedNow?: Date): Promise<RunnerResult> {
  const now = await editLockNow(strapi, providedNow);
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
      scheduleActiveKey(schedule.activeKey),
      now,
      Number(schedule.attempts ?? 0) + 1,
    );
    if (!claimed) continue;
    result.processed += 1;
    try {
      if (await publishOne(strapi, claimed, now)) result.published += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown publication error.';
      const failed = await updateSchedule(strapi, claimed.id, {
        status: 'failed',
        lockedAt: null,
        activeKey: null,
        lastError: message.slice(0, 4000),
      }, {
        status: 'processing',
        activeKey: claimed.activeKey,
      });
      if (!failed) {
        strapi.log.warn(`[scheduled-publication] Claim lost while recording failure for ${schedule.pageDocumentId}.`);
        continue;
      }
      result.failed += 1;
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
