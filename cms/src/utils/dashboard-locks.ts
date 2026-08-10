import type { Core } from '@strapi/strapi';

export const EDIT_LOCK_UID = 'api::edit-lock.edit-lock';
export const EDIT_LOCK_TTL_MS = 60_000;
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

export type EditLockView = {
  lockId: string;
  resourceType: EditLockResource;
  resourceDocumentId: string;
  locale: EditLockLocale;
  regionKey: string;
  ownerUserId: number;
  ownerName: string;
  lastSeenAt: string;
  expiresAt: string;
};

export type OwnedEditLockView = EditLockView;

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
  return regionKey === 'page-settings' || regionKey === 'page-layout' || /^page-section:\d+$/.test(regionKey);
}

export function editLockKey(input: Pick<EditLockInput, 'resourceType' | 'resourceDocumentId' | 'locale' | 'regionKey'>): string {
  return `${input.resourceType}:${input.resourceDocumentId}:${input.locale}:${input.regionKey}`;
}

function active(lock: any, now: Date): boolean {
  return Boolean(lock?.expiresAt && new Date(lock.expiresAt).getTime() > now.getTime());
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

function view(lock: any, name: string): EditLockView {
  return {
    lockId: String(lock.documentId ?? lock.id),
    resourceType: lock.resourceType,
    resourceDocumentId: String(lock.resourceDocumentId),
    locale: lock.locale === 'ar' ? 'ar' : 'en',
    regionKey: String(lock.regionKey),
    ownerUserId: Number(lock.ownerUserId),
    ownerName: name,
    lastSeenAt: new Date(lock.lastSeenAt).toISOString(),
    expiresAt: new Date(lock.expiresAt).toISOString(),
  };
}

function ownedView(lock: any, name: string): OwnedEditLockView {
  return view(lock, name);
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
): Promise<any | null> {
  const locks = await strapi.db.query(EDIT_LOCK_UID).findMany({
    where: {
      resourceType: input.resourceType,
      resourceDocumentId: input.resourceDocumentId,
      locale: input.locale,
    },
    limit: 100,
  });
  const keys = conflictingRegionKeys(input);
  return locks.find((lock: any) => keys.some((key) => key.endsWith('%')
    ? String(lock.regionKey).startsWith(key.slice(0, -1))
    : lock.regionKey === key)) ?? null;
}

export async function listEditLocks(
  strapi: Core.Strapi,
  input: Pick<EditLockInput, 'resourceType' | 'resourceDocumentId' | 'locale'>,
  now = new Date(),
): Promise<EditLockView[]> {
  const locks = await strapi.db.query(EDIT_LOCK_UID).findMany({
    where: {
      resourceType: input.resourceType,
      resourceDocumentId: input.resourceDocumentId,
      locale: input.locale,
      expiresAt: { $gt: now },
    },
    orderBy: { regionKey: 'asc' },
    limit: 100,
  });
  const names = await ownerNames(strapi, locks);
  return locks.map((lock: any) => view(lock, names.get(Number(lock.ownerUserId)) || 'Another editor'));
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
  now = new Date(),
): Promise<void> {
  const locks = await strapi.db.query(EDIT_LOCK_UID).findMany({
    where: {
      resourceType: input.resourceType,
      resourceDocumentId: input.resourceDocumentId,
      locale: input.locale,
      expiresAt: { $gt: now },
    },
    orderBy: { lastSeenAt: 'desc' },
    limit: 100,
  });
  const foreign = locks.find((lock: any) => Number(lock.ownerUserId) !== input.ownerUserId);
  if (foreign) throw new EditLockConflictError(foreign, await ownerName(strapi, Number(foreign.ownerUserId)));
}

export async function acquireEditLock(
  strapi: Core.Strapi,
  input: EditLockInput,
  now = new Date(),
): Promise<OwnedEditLockView> {
  if (!isValidEditRegionKey(input.resourceType, input.regionKey)) {
    throw new Error('This editing region is not supported.');
  }

  try {
    return await strapi.db.transaction(async ({ trx }) => {
      // All page regions share the same draft row, so this serializes the
      // hierarchy check for page-layout versus page-section:* acquisitions.
      await lockResourceRow(strapi, input, trx);

      // These two values are retained only so existing installations whose
      // table still has the old required columns can continue inserting rows.
      // Ownership is deliberately derived from the authenticated user id;
      // neither value is read during lock authorization.
      const data = {
        resourceType: input.resourceType,
        resourceDocumentId: input.resourceDocumentId,
        locale: input.locale,
        regionKey: input.regionKey,
        lockKey: editLockKey(input),
        ownerUserId: input.ownerUserId,
        sessionId: `user:${input.ownerUserId}`,
        tokenHash: `user:${input.ownerUserId}`,
        lastSeenAt: now,
        expiresAt: new Date(now.getTime() + EDIT_LOCK_TTL_MS),
      };
      const existing = await findLock(strapi, input);
      const conflicting = await findConflictingLock(strapi, input);
      const competing = conflicting && (!existing || String(conflicting.id) !== String(existing.id))
        ? conflicting
        : null;

      if (existing && active(existing, now)) {
        if (Number(existing.ownerUserId) === input.ownerUserId) {
          const renewed = await strapi.db.query(EDIT_LOCK_UID).update({
            where: { id: existing.id, ownerUserId: input.ownerUserId },
            data: { lastSeenAt: now, expiresAt: data.expiresAt },
          });
          if (renewed) return ownedView(renewed, await ownerName(strapi, input.ownerUserId));
        }
        throw new EditLockConflictError(existing, await ownerName(strapi, Number(existing.ownerUserId)));
      }

      const competingOwnedByUser = competing
        && Number(competing.ownerUserId) === input.ownerUserId
      if (competing && active(competing, now) && !competingOwnedByUser) {
        throw new EditLockConflictError(competing, await ownerName(strapi, Number(competing.ownerUserId)));
      }

      if (existing) {
        const claimed = await strapi.db.query(EDIT_LOCK_UID).update({
          where: { id: existing.id, expiresAt: { $lte: now } },
          data,
        });
        if (claimed) return ownedView(claimed, await ownerName(strapi, input.ownerUserId));
        const current = await findConflictingLock(strapi, input);
        if (current && active(current, new Date())) {
          throw new EditLockConflictError(current, await ownerName(strapi, Number(current.ownerUserId)));
        }
      }

      const created = await strapi.db.query(EDIT_LOCK_UID).create({ data });
      return ownedView(created, await ownerName(strapi, input.ownerUserId));
    });
  } catch (error) {
    if (error instanceof EditLockConflictError) throw error;
    // The unique lockKey is the final race guard when two users acquire a
    // never-used region at the same time. Re-read after rollback so the loser
    // gets a useful 423 response instead of an opaque database error.
    const current = await findConflictingLock(strapi, input);
    if (current && active(current, new Date())) {
      throw new EditLockConflictError(current, await ownerName(strapi, Number(current.ownerUserId)));
    }
    throw error;
  }
}

export async function assertOwnedEditLock(
  strapi: Core.Strapi,
  input: Pick<EditLockInput, 'resourceType' | 'resourceDocumentId' | 'locale' | 'regionKey' | 'ownerUserId'>,
  now = new Date(),
): Promise<any> {
  const lock = await findLock(strapi, input);
  if (!lock || !active(lock, now)) throw new EditLockNotOwnedError();
  if (Number(lock.ownerUserId) !== input.ownerUserId) {
    throw new EditLockConflictError(lock, await ownerName(strapi, Number(lock.ownerUserId)));
  }
  return lock;
}

export async function heartbeatEditLock(
  strapi: Core.Strapi,
  input: Pick<EditLockInput, 'resourceType' | 'resourceDocumentId' | 'locale' | 'regionKey' | 'ownerUserId'>,
  now = new Date(),
): Promise<OwnedEditLockView> {
  const lock = await assertOwnedEditLock(strapi, input, now);
  const updated = await strapi.db.query(EDIT_LOCK_UID).update({
    where: { id: lock.id, ownerUserId: input.ownerUserId },
    data: {
      lastSeenAt: now,
      expiresAt: new Date(now.getTime() + EDIT_LOCK_TTL_MS),
    },
  });
  if (!updated) throw new EditLockNotOwnedError();
  return ownedView(updated, await ownerName(strapi, input.ownerUserId));
}

export async function releaseEditLock(
  strapi: Core.Strapi,
  input: Pick<EditLockInput, 'resourceType' | 'resourceDocumentId' | 'locale' | 'regionKey' | 'ownerUserId'>,
): Promise<boolean> {
  const deleted = await strapi.db.query(EDIT_LOCK_UID).delete({
    where: {
      lockKey: editLockKey(input),
      ownerUserId: input.ownerUserId,
    },
  });
  return Boolean(deleted);
}
