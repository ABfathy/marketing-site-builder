import { randomUUID } from 'node:crypto';
import type { Core } from '@strapi/strapi';
import type { AuditAction } from './dashboard';

export const OUTBOX_UID = 'api::outbox.outbox-job';

type OutboxPayload = Record<string, unknown>;

function boundedError(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, 4000);
}

export async function enqueueOutbox(
  strapi: Core.Strapi,
  input: { kind: 'audit' | 'invitation_email' | 'host_revalidation'; dedupeKey: string; payload: OutboxPayload; availableAt?: Date },
): Promise<any> {
  const query = strapi.db.query(OUTBOX_UID);
  try {
    return await query.create({
      data: {
        kind: input.kind,
        dedupeKey: input.dedupeKey,
        payload: input.payload,
        status: 'pending',
        attempts: 0,
        availableAt: input.availableAt ?? new Date(),
      } as any,
    });
  } catch (error) {
    if (!/unique|duplicate|constraint/i.test(boundedError(error))) throw error;
    const existing = await query.findOne({ where: { dedupeKey: input.dedupeKey } });
    if (!existing) throw error;
    return existing;
  }
}

export async function enqueueAudit(
  strapi: Core.Strapi,
  input: { action: AuditAction; actor: number; organization: string | number; targetType?: string; targetDocumentId?: string; metadata?: Record<string, unknown>; site?: string | number; page?: string | number; eventId?: string },
): Promise<any> {
  const eventId = input.eventId ?? randomUUID();
  return enqueueOutbox(strapi, {
    kind: 'audit',
    dedupeKey: `audit:${eventId}`,
    payload: { ...input, eventId },
  });
}
