import { randomUUID } from 'node:crypto';
import type { Core } from '@strapi/strapi';
import { sendInvitationEmail, notifyHostRevalidation, audit, hashInvitationToken } from './dashboard';
import { enqueueOutbox, OUTBOX_UID } from './outbox-enqueue';

export { enqueueOutbox } from './outbox-enqueue';
export { OUTBOX_UID } from './outbox-enqueue';
export const OUTBOX_MAX_ATTEMPTS = 10;
export const OUTBOX_BATCH_SIZE = 20;
export const OUTBOX_STALE_AFTER_MS = 10 * 60 * 1000;
export const OUTBOX_BASE_BACKOFF_MS = 60 * 1000;
export const OUTBOX_MAX_BACKOFF_MS = 60 * 60 * 1000;

export type OutboxKind = 'audit' | 'invitation_email' | 'host_revalidation';
export type OutboxStatus = 'pending' | 'processing' | 'succeeded' | 'failed';

type OutboxPayload = Record<string, unknown>;

function boundedError(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, 4000);
}

export function retryDelay(attempts: number): number {
  return Math.min(OUTBOX_MAX_BACKOFF_MS, OUTBOX_BASE_BACKOFF_MS * (2 ** Math.max(0, attempts - 1)));
}

async function processJob(strapi: Core.Strapi, job: any): Promise<void> {
  const payload = (job.payload ?? {}) as OutboxPayload;
  if (job.kind === 'audit') {
    await audit(strapi, payload as any);
    return;
  }
  if (job.kind === 'invitation_email') {
    await sendInvitationEmail(strapi, payload as any);
    if (typeof payload.invitationDocumentId === 'string' && typeof payload.token === 'string') {
      await strapi.db.query('api::invitation.invitation').update({
        where: {
          documentId: payload.invitationDocumentId,
          tokenHash: hashInvitationToken(payload.token),
          status: 'pending',
        },
        data: { status: 'sent' },
      });
    }
    return;
  }
  if (job.kind === 'host_revalidation') {
    await notifyHostRevalidation(strapi, payload as any);
    return;
  }
  throw new Error(`Unsupported outbox job kind: ${String(job.kind)}`);
}

async function markJob(strapi: Core.Strapi, id: number, data: Record<string, unknown>, activeKey: string) {
  return strapi.db.query(OUTBOX_UID).update({ where: { id, status: 'processing', lockedBy: activeKey }, data: data as any });
}

export async function recoverStaleOutboxJobs(strapi: Core.Strapi, now = new Date()): Promise<number> {
  const before = new Date(now.getTime() - OUTBOX_STALE_AFTER_MS);
  const result = await strapi.db.query(OUTBOX_UID).updateMany({
    where: { status: 'processing', lockedAt: { $lt: before } },
    data: { status: 'pending', lockedAt: null, lockedBy: null, availableAt: now } as any,
  });
  return Number(result);

}

export async function processOutboxBatch(strapi: Core.Strapi, providedNow = new Date()): Promise<{ processed: number; succeeded: number; retried: number; failed: number }> {
  const now = providedNow;
  await recoverStaleOutboxJobs(strapi, now);
  const candidates = await strapi.db.query(OUTBOX_UID).findMany({
    where: { status: 'pending', availableAt: { $lte: now } },
    orderBy: { availableAt: 'asc' },
    limit: OUTBOX_BATCH_SIZE,
  });
  const result = { processed: 0, succeeded: 0, retried: 0, failed: 0 };
  for (const candidate of candidates) {
    const lockedBy = randomUUID();
    const claimed = await strapi.db.query(OUTBOX_UID).update({
      where: { id: candidate.id, status: 'pending', availableAt: { $lte: now } },
      data: { status: 'processing', lockedAt: now, lockedBy } as any,
    });
    if (!claimed) continue;
    result.processed += 1;
    const attempts = Number(candidate.attempts ?? 0) + 1;
    try {
      await processJob(strapi, { ...candidate, attempts });
      const completed = await markJob(strapi, candidate.id, { status: 'succeeded', attempts, completedAt: new Date(), lockedAt: null, lockedBy: null, lastError: null }, lockedBy);
      if (completed) result.succeeded += 1;
    } catch (error) {
      const message = boundedError(error);
      const terminal = attempts >= OUTBOX_MAX_ATTEMPTS;
      const updated = await markJob(strapi, candidate.id, {
        status: terminal ? 'failed' : 'pending',
        attempts,
        availableAt: new Date(now.getTime() + retryDelay(attempts)),
        lockedAt: null,
        lockedBy: null,
        lastError: message,
      }, lockedBy);
      if (!updated) continue;
      if (terminal) {
        result.failed += 1;
        strapi.log.error(`[outbox] terminal_failure kind=${candidate.kind} id=${candidate.id} error=${message}`);
      } else {
        result.retried += 1;
        strapi.log.warn(`[outbox] retry kind=${candidate.kind} id=${candidate.id} attempt=${attempts} error=${message}`);
      }
    }
  }
  return result;
}
