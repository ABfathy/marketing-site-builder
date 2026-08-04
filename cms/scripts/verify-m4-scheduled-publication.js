'use strict';

const assert = require('node:assert/strict');
const { createStrapi, compileStrapi } = require('@strapi/strapi');

const SITE_UID = 'api::site.site';
const PAGE_UID = 'api::page.page';
const SCHEDULE_UID = 'api::scheduled-publication.scheduled-publication';

async function main() {
  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();
  let pageDocumentId = null;
  let scheduleId = null;
  try {
    const site = await app.db.query(SITE_UID).findOne({ select: ['id', 'documentId', 'slug'], populate: { organization: true } });
    const actor = await app.db.query('plugin::users-permissions.user').findOne({ select: ['id'] });
    assert.ok(site?.documentId, 'A Site is required for the scheduled-publication verification.');
    assert.ok(actor?.id, 'A user is required for the scheduled-publication audit event.');

    const path = `/__scheduled-publication-verification-${Date.now()}`;
    const title = 'Frozen scheduled snapshot';
    const page = await app.documents(PAGE_UID).create({
      locale: 'en',
      status: 'draft',
      data: { title, path, pageType: 'landing', sections: [], site: site.documentId },
    });
    pageDocumentId = page.documentId;
    assert.ok(pageDocumentId, 'The verification page could not be created.');

    const schedule = await app.db.query(SCHEDULE_UID).create({
      data: {
        organizationDocumentId: site.organization?.documentId || 'verification-organization',
        siteDocumentId: site.documentId,
        pageDocumentId,
        pagePath: path,
        locale: 'en',
        scheduledAt: new Date(Date.now() - 5_000),
        timezone: 'UTC',
        snapshot: { title, path, pageType: 'landing', sections: [] },
        draftUpdatedAt: page.updatedAt,
        creatorUserId: actor.id,
        status: 'scheduled',
        attempts: 0,
      },
    });
    scheduleId = schedule.id;
    assert.equal(schedule.snapshot.site, undefined, 'The page snapshot must not include the Site shell.');

    await assert.rejects(
      () => app.documents(PAGE_UID).update({
        documentId: pageDocumentId,
        locale: 'en',
        status: 'draft',
        data: { title: 'This must not replace the frozen snapshot' },
      }),
      /locked by a scheduled publication/i,
      'A scheduled page draft must be locked against later edits.',
    );

    const cron = app.config.get('server.cron');
    const task = cron?.tasks?.['scheduled-publications'];
    assert.ok(task && typeof task === 'object' && typeof task.task === 'function', 'The scheduled-publications cron task is not configured.');
    await task.task({ strapi: app });

    const published = await app.documents(PAGE_UID).findFirst({
      locale: 'en',
      status: 'published',
      filters: { documentId: pageDocumentId, site: { documentId: site.documentId } },
      fields: ['documentId', 'title', 'path'],
    });
    assert.equal(published?.title, title, 'The worker did not publish the frozen page snapshot.');
    assert.equal(published?.path, path, 'The worker published a different page path.');

    const completed = await app.db.query(SCHEDULE_UID).findOne({ where: { id: scheduleId } });
    assert.equal(completed?.status, 'published', 'The schedule was not marked published.');
    assert.equal(completed?.pageDocumentId, pageDocumentId, 'The schedule changed page scope.');
    console.log('M4 scheduled publication snapshot, lock, cron, and page-only checks passed.');
  } finally {
    if (scheduleId) {
      await app.db.query(SCHEDULE_UID).delete({ where: { id: scheduleId } }).catch(() => undefined);
    }
    if (pageDocumentId) {
      await app.documents(PAGE_UID).unpublish({ documentId: pageDocumentId, locale: 'en' }).catch(() => undefined);
      await app.documents(PAGE_UID).delete({ documentId: pageDocumentId, locale: 'en' }).catch(() => undefined);
    }
    await app.destroy();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
