import { randomBytes } from 'node:crypto';
import type { Core } from '@strapi/strapi';
import { isValidSectionId } from './section-identity';

export const EDIT_LOCK_UID = 'api::edit-lock.edit-lock';
export const EDIT_LOCK_TTL_MS = 60_000;
export const MAX_EDITOR_LOCK_HEARTBEAT_ENTRIES = 100;
const EDIT_LOCK_HEARTBEAT_CONCURRENCY = 8;
const USER_UID = 'plugin::users-permissions.user';
const RESOURCE_UIDS: Record<EditLockResource, string> = {
  page: 'api::page.page',
  site: 'api::site.site',
};

export type EditLockResource = 'page' | 'site';
export type EditLockLocale = 'en' | 'ar';

export type EditLockInput = {
  resourceType: EditLockResource;
  resourceDocumentId: string;
  locale: EditLockLocale;
  regionKey: string;
  ownerUserId: number;
};

export type OwnedEditLockInput = EditLockInput & {
  leaseToken: string;
};

export type EditLockListInput = Pick<EditLockInput, 'resourceType' | 'resourceDocumentId' | 'locale'> & {
  ownerUserId?: number;
};

export type HeartbeatExpiredEditLock = Pick<OwnedEditLockInput, 'resourceType' | 'resourceDocumentId' | 'locale' | 'regionKey'>;
export type HeartbeatFailedEditLock = HeartbeatExpiredEditLock;

export type HeartbeatEditLocksResult = {
  renewed: OwnedEditLockView[];
  expired: HeartbeatExpiredEditLock[];
  failed: HeartbeatFailedEditLock[];
  serverNow: string;
};

export type EditLockView = {
  lockId: string;
  resourceType: EditLockResource;
  resourceDocumentId: string;
  locale: EditLockLocale;
  regionKey: string;
  leaseToken?: string;
  ownerUserId: number;
  ownerName: string;
  lastSeenAt: string;
  expiresAt: string;
};

export type OwnedEditLockView = EditLockView & {
  leaseToken: string;
};

export class EditLockConflictError extends Error {
  readonly lock: any;
  readonly ownerName: string;

  constructor(lock: any, ownerName = 'Another editor') {
    super(`${ownerName} is currently editing this region.`);
    this.name = 'EditLockConflictError';
    this.lock = lock;
    this.ownerName = ownerName;
  }
}

export class EditLockNotOwnedError extends Error {
  constructor(message = 'This editing lock is no longer active.') {
    super(message);
    this.name = 'EditLockNotOwnedError';
  }
}

export function isValidEditRegionKey(resourceType: EditLockResource, regionKey: unknown): regionKey is string {
  if (typeof regionKey !== 'string' || regionKey.length > 160) return false;
  if (resourceType === 'site') return regionKey === 'site-header' || regionKey === 'site-footer';
  if (regionKey === 'page-settings' || regionKey === 'page-layout') return true;
  return regionKey.startsWith('page-section:')
    && isValidSectionId(regionKey.slice('page-section:'.length));
}

export function editLockKey(input: Pick<EditLockInput, 'resourceType' | 'resourceDocumentId' | 'locale' | 'regionKey'>): string {
  return `${input.resourceType}:${input.resourceDocumentId}:${input.locale}:${input.regionKey}`;
}

function parseDatabaseDate(value: unknown): Date | null {
  if (value instanceof Date && Number.isFinite(value.getTime())) return value;
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const text = String(value).trim();
  if (!text) return null;
  const normalized = text.includes('T') ? text : text.replace(' ', 'T');
  const parsed = new Date(/[zZ]$|[+-]\d{2}:?\d{2}$/.test(normalized) ? normalized : `${normalized}Z`);
  return Number.isFinite(parsed.getTime()) ? parsed : null;
}

/**
 * Lease decisions must use the shared database clock rather than the clock of
 * whichever CMS instance handled the request. An explicit date remains
 * supported for deterministic unit tests and transaction-local callers.
 */
export async function editLockNow(strapi: Core.Strapi, providedNow?: Date, trx?: any): Promise<Date> {
  if (providedNow) return providedNow;
  const connection = strapi.db.getConnection();
  const query = connection
    .select(connection.raw('CURRENT_TIMESTAMP as now'))
    .first();
  if (trx) query.transacting(trx);
  const row = await query;
  const parsed = parseDatabaseDate(row?.now);
  if (!parsed) throw new Error('The database returned an invalid lease clock value.');
  return parsed;
}

function active(lock: any, now: Date): boolean {
  const expiresAt = parseDatabaseDate(lock?.expiresAt);
  return Boolean(expiresAt && expiresAt.getTime() > now.getTime());
}

function isoDatabaseDate(value: unknown): string {
  const parsed = parseDatabaseDate(value);
  if (!parsed) throw new Error('The database returned an invalid editing lease timestamp.');
  return parsed.toISOString();
}

async function ownerName(strapi: Core.Strapi, ownerUserId: number): Promise<string> {
  const user = await strapi.db.query(USER_UID).findOne({
    where: { id: ownerUserId },
    select: ['username', 'email'],
  });
  return String(user?.username || user?.email || 'Another editor');
}

async function ownerNames(strapi: Core.Strapi, locks: any[]): Promise<Map<number, string>> {
  const ids = [...new Set(locks.map((lock) => Number(lock.ownerUserId)).filter(Number.isFinite))];
  if (!ids.length) return new Map();
  const users = await strapi.db.query(USER_UID).findMany({
    where: { id: { $in: ids } },
    select: ['id', 'username', 'email'],
  });
  return new Map(users.map((user: any) => [
    Number(user.id),
    String(user.username || user.email || 'Another editor'),
  ]));
}

function view(lock: any, name: string, includeLeaseToken = false): EditLockView {
  const result: EditLockView = {
    lockId: String(lock.documentId ?? lock.id),
    resourceType: lock.resourceType,
    resourceDocumentId: String(lock.resourceDocumentId),
    locale: lock.locale === 'ar' ? 'ar' : 'en',
    regionKey: String(lock.regionKey),
    ownerUserId: Number(lock.ownerUserId),
    ownerName: name,
    lastSeenAt: isoDatabaseDate(lock.lastSeenAt),
    expiresAt: isoDatabaseDate(lock.expiresAt),
  };
  if (includeLeaseToken && typeof lock.leaseToken === 'string' && lock.leaseToken) {
    result.leaseToken = lock.leaseToken;
  }
  return result;
}

function ownedView(lock: any, name: string): OwnedEditLockView {
  return {
    ...view(lock, name, true),
    leaseToken: String(lock.leaseToken),
  };
}

async function findLock(strapi: Core.Strapi, input: Pick<EditLockInput, 'resourceType' | 'resourceDocumentId' | 'locale' | 'regionKey'>): Promise<any | null> {
  return strapi.db.query(EDIT_LOCK_UID).findOne({
    where: { lockKey: editLockKey(input) },
  });
}

async function lockResourceRow(
  strapi: Core.Strapi,
  input: Pick<EditLockInput, 'resourceType' | 'resourceDocumentId' | 'locale'>,
  trx: any,
): Promise<void> {
  const uid = RESOURCE_UIDS[input.resourceType];
  const metadata = strapi.db.metadata.get(uid) as any;
  const documentIdColumn = metadata.attributes?.documentId?.columnName ?? 'document_id';
  const localeColumn = metadata.attributes?.locale?.columnName ?? 'locale';
  const publishedAtColumn = metadata.attributes?.publishedAt?.columnName ?? 'published_at';
  const revisionColumn = metadata.attributes?.editRevision?.columnName ?? 'edit_revision';
  const table = () => strapi.db.getConnection(metadata.tableName);
  const where = {
    [documentIdColumn]: input.resourceDocumentId,
    [localeColumn]: input.locale,
    [publishedAtColumn]: null,
  };

  // The no-op update makes SQLite take a write lock as well; FOR UPDATE is
  // ignored by SQLite, while PostgreSQL/MySQL use the row lock below.
  const touched = await table()
    .where(where)
    .update({ [revisionColumn]: trx.raw('??', [revisionColumn]) })
    .transacting(trx);
  if (!touched) throw new Error('The editable document no longer exists.');

  await table()
    .select('id')
    .where(where)
    .forUpdate()
    .transacting(trx)
    .first();
}

function conflictingRegionKeys(input: Pick<EditLockInput, 'resourceType' | 'regionKey'>): string[] {
  if (input.resourceType !== 'page') return [input.regionKey];
  if (input.regionKey === 'page-layout') return ['page-layout', 'page-section:%'];
  if (input.regionKey.startsWith('page-section:')) return [input.regionKey, 'page-layout'];
  return [input.regionKey];
}

async function findConflictingLock(
  strapi: Core.Strapi,
  input: Pick<EditLockInput, 'resourceType' | 'resourceDocumentId' | 'locale' | 'regionKey'>,
  providedNow?: Date,
  trx?: any,
): Promise<any | null> {
  const now = await editLockNow(strapi, providedNow, trx);
  const locks = await strapi.db.query(EDIT_LOCK_UID).findMany({
    where: {
      resourceType: input.resourceType,
      resourceDocumentId: input.resourceDocumentId,
      locale: input.locale,
      expiresAt: { $gt: now },
    },
  });
  const validLocks = filterValidStoredLocks(strapi, input.resourceType, locks, 'checking conflicts')
    .filter((lock: any) => active(lock, now));
  const keys = conflictingRegionKeys(input);
  return validLocks.find((lock: any) => keys.some((key) => key.endsWith('%')
    ? String(lock.regionKey).startsWith(key.slice(0, -1))
    : lock.regionKey === key)) ?? null;
}

function filterValidStoredLocks(
  strapi: Core.Strapi,
  resourceType: EditLockResource,
  locks: any[],
  context: string,
): any[] {
  return locks.filter((lock: any) => {
    const valid = lock?.resourceType === resourceType
      && isValidEditRegionKey(resourceType, lock?.regionKey)
      && typeof lock?.resourceDocumentId === 'string'
      && (lock?.locale === 'en' || lock?.locale === 'ar')
      && Number.isFinite(Number(lock?.ownerUserId))
      && parseDatabaseDate(lock?.lastSeenAt) !== null
      && parseDatabaseDate(lock?.expiresAt) !== null
      && typeof lock?.leaseToken === 'string'
      && lock.leaseToken.length > 0;
    if (!valid) {
      strapi.log.warn(
        `[dashboard-locks] Rejected malformed lock row while ${context}: ${JSON.stringify({
          resourceType: lock?.resourceType,
          regionKey: lock?.regionKey,
        })}.`,
      );
    }
    return valid;
  });
}

export async function listEditLocksForResources(
  strapi: Core.Strapi,
  inputs: EditLockListInput[],
  providedNow?: Date,
): Promise<EditLockView[]> {
  if (!inputs.length) return [];
  const now = await editLockNow(strapi, providedNow);

  const locks = await strapi.db.query(EDIT_LOCK_UID).findMany({
    where: {
      $or: inputs.map((input) => ({
        resourceType: input.resourceType,
        resourceDocumentId: input.resourceDocumentId,
        locale: input.locale,
        expiresAt: { $gt: now },
      })),
    },
    orderBy: { regionKey: 'asc' },
  });

  const validLocks = locks.filter((lock: any) => {
    const input = inputs.find((candidate) => (
      candidate.resourceType === lock?.resourceType
      && candidate.resourceDocumentId === String(lock?.resourceDocumentId)
      && candidate.locale === lock?.locale
    ));
    if (!input) return false;
    return filterValidStoredLocks(strapi, input.resourceType, [lock], 'building lock list').length > 0;
  });
  const names = await ownerNames(strapi, validLocks);
  return validLocks.map((lock: any) => {
    const input = inputs.find((candidate) => (
      candidate.resourceType === lock.resourceType
      && candidate.resourceDocumentId === String(lock.resourceDocumentId)
      && candidate.locale === lock.locale
    ));
    return view(
      lock,
      names.get(Number(lock.ownerUserId)) || 'Another editor',
      Number(lock.ownerUserId) === input?.ownerUserId,
    );
  });
}

export async function listEditLocks(
  strapi: Core.Strapi,
  input: EditLockListInput,
  providedNow?: Date,
): Promise<EditLockView[]> {
  return listEditLocksForResources(strapi, [input], providedNow);
}

/**
 * Publishing is page/site-wide, so an active lock from another editor must
 * stop the operation even when that editor is working in a different region.
 * The caller should run this while holding the draft-row lock so a new lock
 * cannot be acquired between this check and publication.
 */
export async function assertNoForeignEditLocks(
  strapi: Core.Strapi,
  input: Pick<EditLockInput, 'resourceType' | 'resourceDocumentId' | 'locale' | 'ownerUserId'>,
  providedNow?: Date,
): Promise<void> {
  const now = await editLockNow(strapi, providedNow);
  const locks = await strapi.db.query(EDIT_LOCK_UID).findMany({
    where: {
      resourceType: input.resourceType,
      resourceDocumentId: input.resourceDocumentId,
      locale: input.locale,
      expiresAt: { $gt: now },
      ownerUserId: { $ne: input.ownerUserId },
    },
    orderBy: { lastSeenAt: 'desc' },
  });
  const validLocks = filterValidStoredLocks(strapi, input.resourceType, locks, 'checking publish ownership');
  const foreign = validLocks.find((lock: any) => active(lock, now) && Number(lock.ownerUserId) !== input.ownerUserId);
  if (foreign) throw new EditLockConflictError(foreign, await ownerName(strapi, Number(foreign.ownerUserId)));
}

async function acquireEditLockRow(
  strapi: Core.Strapi,
  input: EditLockInput,
  now: Date,
  trx: any,
): Promise<any> {
  // All page regions share the same draft row, so this serializes the
  // hierarchy check for page-layout versus page-section:* acquisitions.
  await lockResourceRow(strapi, input, trx);

  const leaseToken = randomBytes(32).toString('base64url');
  const data = {
    resourceType: input.resourceType,
    resourceDocumentId: input.resourceDocumentId,
    locale: input.locale,
    regionKey: input.regionKey,
    lockKey: editLockKey(input),
    ownerUserId: input.ownerUserId,
    leaseToken,
    lastSeenAt: now,
    expiresAt: new Date(now.getTime() + EDIT_LOCK_TTL_MS),
  };
  const existing = await findLock(strapi, input);
  const conflicting = await findConflictingLock(strapi, input, now, trx);
  const competing = conflicting && (!existing || String(conflicting.id) !== String(existing.id))
    ? conflicting
    : null;

  if (existing && active(existing, now)) {
    if (Number(existing.ownerUserId) === input.ownerUserId) {
      // Ownership is deliberately user-scoped. Repeated acquisitions by the
      // authenticated owner renew the same active lease; the token only
      // changes after expiry or ownership changes.
      const existingLeaseToken = typeof existing.leaseToken === 'string' && existing.leaseToken
        ? existing.leaseToken
        : data.leaseToken;
      const renewed = await strapi.db.query(EDIT_LOCK_UID).update({
        where: { id: existing.id, ownerUserId: input.ownerUserId },
        data: { leaseToken: existingLeaseToken, lastSeenAt: now, expiresAt: data.expiresAt },
      });
      if (renewed) return renewed;
    }
    throw new EditLockConflictError(existing, await ownerName(strapi, Number(existing.ownerUserId)));
  }

  const competingOwnedByUser = competing
    && Number(competing.ownerUserId) === input.ownerUserId;
  if (competing && active(competing, now) && !competingOwnedByUser) {
    throw new EditLockConflictError(competing, await ownerName(strapi, Number(competing.ownerUserId)));
  }

  if (existing) {
    const existingExpiresAt = parseDatabaseDate(existing.expiresAt);
    const claimWhere = !existingExpiresAt || existingExpiresAt.getTime() <= now.getTime()
      ? { id: existing.id, lockKey: data.lockKey }
      : { id: existing.id, expiresAt: { $lte: now } };
    const claimed = await strapi.db.query(EDIT_LOCK_UID).update({
      where: claimWhere,
      data,
    });
    if (claimed) return claimed;
    const current = await findConflictingLock(strapi, input, now, trx);
    if (current && active(current, now)) {
      throw new EditLockConflictError(current, await ownerName(strapi, Number(current.ownerUserId)));
    }
  }

  return strapi.db.query(EDIT_LOCK_UID).create({ data });
}

function uniqueLockInputs<T extends EditLockInput>(inputs: T[]): T[] {
  return [...new Map(inputs.map((input) => [editLockKey(input), input])).values()];
}

async function recoverAcquireConflict(
  strapi: Core.Strapi,
  inputs: EditLockInput[],
  error: unknown,
): Promise<never> {
  if (error instanceof EditLockConflictError) throw error;
  const now = await editLockNow(strapi);
  for (const input of inputs) {
    const current = await findConflictingLock(strapi, input);
    if (current && active(current, now)) {
      throw new EditLockConflictError(current, await ownerName(strapi, Number(current.ownerUserId)));
    }
  }
  throw error;
}

export async function acquireEditLocks(
  strapi: Core.Strapi,
  inputs: EditLockInput[],
  providedNow?: Date,
): Promise<OwnedEditLockView[]> {
  const unique = uniqueLockInputs(inputs);
  if (!unique.length) return [];
  if (unique.length > MAX_EDITOR_LOCK_HEARTBEAT_ENTRIES) {
    throw new Error('Too many editing locks were supplied.');
  }
  for (const input of unique) {
    if (!isValidEditRegionKey(input.resourceType, input.regionKey)) {
      throw new Error('This editing region is not supported.');
    }
  }

  try {
    const rows = await strapi.db.transaction(async ({ trx }) => {
      const now = await editLockNow(strapi, providedNow, trx);
      const ordered = [...unique].sort((left, right) => (
        `${left.resourceType}:${left.resourceDocumentId}:${left.locale}`
          .localeCompare(`${right.resourceType}:${right.resourceDocumentId}:${right.locale}`)
          || left.regionKey.localeCompare(right.regionKey)
      ));
      const byKey = new Map<string, any>();
      for (const input of ordered) {
        byKey.set(editLockKey(input), await acquireEditLockRow(strapi, input, now, trx));
      }
      return unique.map((input) => byKey.get(editLockKey(input)));
    });
    const names = await ownerNames(strapi, rows);
    return rows.map((row: any) => ownedView(row, names.get(Number(row.ownerUserId)) || 'Another editor'));
  } catch (error) {
    return recoverAcquireConflict(strapi, unique, error);
  }
}

export async function acquireEditLock(
  strapi: Core.Strapi,
  input: EditLockInput,
  providedNow?: Date,
): Promise<OwnedEditLockView> {
  const [lock] = await acquireEditLocks(strapi, [input], providedNow);
  return lock;
}

/**
 * Validate all leases for one save request with one read per resource scope.
 * The draft-row transaction still serializes the write; this avoids turning
 * a large scoped save into one lock-table query per region.
 */
export async function assertOwnedEditLocks(
  strapi: Core.Strapi,
  inputs: OwnedEditLockInput[],
  providedNow?: Date,
): Promise<void> {
  const unique = uniqueLockInputs(inputs);
  if (!unique.length) return;
  const now = await editLockNow(strapi, providedNow);
  const grouped = new Map<string, OwnedEditLockInput[]>();
  for (const input of unique) {
    const scope = `${input.resourceType}:${input.resourceDocumentId}:${input.locale}:${input.ownerUserId}`;
    const group = grouped.get(scope) ?? [];
    group.push(input);
    grouped.set(scope, group);
  }

  for (const group of grouped.values()) {
    const first = group[0];
    const rows = await strapi.db.query(EDIT_LOCK_UID).findMany({
      where: {
        resourceType: first.resourceType,
        resourceDocumentId: first.resourceDocumentId,
        locale: first.locale,
        regionKey: { $in: group.map((input) => input.regionKey) },
        expiresAt: { $gt: now },
      },
    });
    const validRows = filterValidStoredLocks(strapi, first.resourceType, rows, 'checking save ownership');
    const byRegion = new Map(validRows.map((row: any) => [String(row.regionKey), row]));
    for (const input of group) {
      const lock = byRegion.get(input.regionKey);
      if (!lock) throw new EditLockNotOwnedError();
      if (Number(lock.ownerUserId) !== input.ownerUserId) {
        throw new EditLockConflictError(lock, await ownerName(strapi, Number(lock.ownerUserId)));
      }
      if (lock.leaseToken !== input.leaseToken) throw new EditLockNotOwnedError();
    }
  }
}

export async function assertOwnedEditLock(
  strapi: Core.Strapi,
  input: OwnedEditLockInput,
  providedNow?: Date,
): Promise<any> {
  const now = await editLockNow(strapi, providedNow);
  const lock = await findLock(strapi, input);
  if (!lock || !active(lock, now)) throw new EditLockNotOwnedError();
  if (Number(lock.ownerUserId) !== input.ownerUserId) {
    throw new EditLockConflictError(lock, await ownerName(strapi, Number(lock.ownerUserId)));
  }
  if (lock.leaseToken !== input.leaseToken) {
    throw new EditLockNotOwnedError();
  }
  return lock;
}

async function heartbeatEditLockRow(
  strapi: Core.Strapi,
  input: OwnedEditLockInput,
  now: Date,
): Promise<any> {
  const updated = await strapi.db.query(EDIT_LOCK_UID).update({
    // Keep the lease check in the same UPDATE as the renewal. A heartbeat
    // that was delayed past expiry must not resurrect the row.
    where: {
      lockKey: editLockKey(input),
      ownerUserId: input.ownerUserId,
      leaseToken: input.leaseToken,
      expiresAt: { $gt: now },
    },
    data: {
      lastSeenAt: now,
      expiresAt: new Date(now.getTime() + EDIT_LOCK_TTL_MS),
    },
  });
  if (!updated) throw new EditLockNotOwnedError();
  return updated;
}

export async function heartbeatEditLock(
  strapi: Core.Strapi,
  input: OwnedEditLockInput,
  providedNow?: Date,
): Promise<OwnedEditLockView> {
  const now = await editLockNow(strapi, providedNow);
  const updated = await heartbeatEditLockRow(strapi, input, now);
  return ownedView(updated, await ownerName(strapi, input.ownerUserId));
}

export async function heartbeatEditLocks(
  strapi: Core.Strapi,
  inputs: OwnedEditLockInput[],
  providedNow?: Date,
): Promise<HeartbeatEditLocksResult> {
  const unique = uniqueLockInputs(inputs);
  if (unique.length > MAX_EDITOR_LOCK_HEARTBEAT_ENTRIES) {
    throw new Error('Too many editing locks were supplied.');
  }
  const now = await editLockNow(strapi, providedNow);
  const results: Array<{
    input: OwnedEditLockInput;
    updated?: any;
    expired?: true;
    failed?: true;
  }> = [];
  for (let index = 0; index < unique.length; index += EDIT_LOCK_HEARTBEAT_CONCURRENCY) {
    const batch = unique.slice(index, index + EDIT_LOCK_HEARTBEAT_CONCURRENCY);
    const settled = await Promise.all(batch.map(async (input) => {
      try {
        return { input, updated: await heartbeatEditLockRow(strapi, input, now) };
      } catch (error) {
        if (error instanceof EditLockNotOwnedError) return { input, expired: true as const };
        return { input, failed: true as const };
      }
    }));
    results.push(...settled);
  }

  const renewedRows = results.flatMap((result) => 'updated' in result ? [result.updated] : []);
  const names = await ownerNames(strapi, renewedRows);
  return {
    renewed: results.flatMap((result) => 'updated' in result
      ? [ownedView(result.updated, names.get(Number(result.updated.ownerUserId)) || 'Another editor')]
      : []),
    expired: results.flatMap((result) => 'expired' in result ? [result.input] : []),
    failed: results.flatMap((result) => 'failed' in result ? [result.input] : []),
    serverNow: now.toISOString(),
  };
}

export async function purgeExpiredEditLocks(strapi: Core.Strapi, providedNow?: Date, limit = 200): Promise<number> {
  const now = await editLockNow(strapi, providedNow);
  const expired = await strapi.db.query(EDIT_LOCK_UID).findMany({
    where: { expiresAt: { $lte: now } },
    select: ['id'],
    limit,
  });
  if (!expired.length) return 0;
  const deleted = await strapi.db.query(EDIT_LOCK_UID).deleteMany({
    where: {
      id: { $in: expired.map((lock: any) => lock.id) },
      expiresAt: { $lte: now },
    },
  });
  return Number(deleted?.count ?? 0);
}

export async function releaseEditLock(
  strapi: Core.Strapi,
  input: OwnedEditLockInput,
): Promise<boolean> {
  const deleted = await strapi.db.query(EDIT_LOCK_UID).delete({
    where: {
      lockKey: editLockKey(input),
      ownerUserId: input.ownerUserId,
      leaseToken: input.leaseToken,
    },
  });
  return Boolean(deleted);
}
