'use strict';

const { createStrapi, compileStrapi } = require('@strapi/strapi');

const MEMBERSHIP_UID = 'api::membership.membership';
const SITE_UID = 'api::site.site';
const PAGE_UID = 'api::page.page';
const ORGANIZATION_SLUG = process.env.DASHBOARD_ORGANIZATION_SLUG || 'marketing-concepts';
const DRAFT_MARKER = process.env.DASHBOARD_DRAFT_MARKER || '[DRAFT FIXTURE]';

const password = process.env.DASHBOARD_SEED_PASSWORD;
const users = [
  { email: process.env.DASHBOARD_OWNER_EMAIL || 'owner@example.com', username: 'workspace-owner', role: 'owner' },
  { email: process.env.DASHBOARD_ADMIN_EMAIL || 'admin@example.com', username: 'workspace-admin', role: 'admin' },
  { email: process.env.DASHBOARD_EDITOR_EMAIL || 'editor@example.com', username: 'workspace-editor', role: 'editor' },
  { email: process.env.DASHBOARD_VIEWER_EMAIL || 'viewer@example.com', username: 'workspace-viewer', role: 'viewer' },
];

async function ensureUser(strapi, definition, authenticatedRole) {
  const email = definition.email.trim().toLowerCase();
  const existing = await strapi.db.query('plugin::users-permissions.user').findOne({ where: { email } });
  if (existing) return existing;
  return strapi.plugin('users-permissions').service('user').add({
    username: definition.username,
    email,
    password,
    provider: 'local',
    confirmed: true,
    role: authenticatedRole.id,
  });
}

async function ensureMembership(strapi, organization, user, role) {
  const existing = await strapi.db.query(MEMBERSHIP_UID).findOne({
    where: { user: { id: user.id }, organization: { id: organization.id } },
  });
  if (existing) {
    await strapi.db.query(MEMBERSHIP_UID).update({ where: { id: existing.id }, data: { role, status: 'active' } });
    return existing;
  }
  return strapi.documents(MEMBERSHIP_UID).create({
    data: { user: user.id, organization: organization.documentId, role, status: 'active' },
  });
}

async function ensureDraftFixture(strapi, organization) {
  const site = await strapi.documents(SITE_UID).findFirst({
    locale: 'en',
    status: 'draft',
    filters: { slug: 'atelier', organization: { documentId: organization.documentId } },
    fields: ['documentId', 'name'],
  });
  if (!site) throw new Error('The Atelier site was not found. Run the marketing seed first.');

  const [draft, published] = await Promise.all([
    strapi.documents(PAGE_UID).findFirst({
      locale: 'en',
      status: 'draft',
      filters: { path: '/', site: { documentId: site.documentId } },
      fields: ['documentId', 'title'],
    }),
    strapi.documents(PAGE_UID).findFirst({
      locale: 'en',
      status: 'published',
      filters: { path: '/', site: { documentId: site.documentId } },
      fields: ['documentId', 'title'],
    }),
  ]);
  if (!draft || !published) throw new Error('The Atelier homepage must have both draft and published versions. Run the marketing seed first.');

  const publishedTitle = `${site.name} Homepage`;
  const draftTitle = `${publishedTitle} ${DRAFT_MARKER}`;
  let publishedWasCorrected = false;
  if (published.title !== publishedTitle) {
    publishedWasCorrected = true;
    await strapi.documents(PAGE_UID).update({
      documentId: published.documentId,
      locale: 'en',
      status: 'draft',
      data: { title: publishedTitle },
    });
    await strapi.documents(PAGE_UID).publish({ documentId: published.documentId, locale: 'en' });
  }
  if (publishedWasCorrected || draft.title !== draftTitle) {
    await strapi.documents(PAGE_UID).update({
      documentId: draft.documentId,
      locale: 'en',
      status: 'draft',
      data: { title: draftTitle },
    });
  }
  console.log(`Draft fixture: ${draftTitle} / published: ${publishedTitle}`);
}

async function main() {
  if (!password || password.length < 8) throw new Error('Set DASHBOARD_SEED_PASSWORD to a password of at least 8 characters before seeding dashboard users.');
  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();
  try {
    const organization = await app.db.query('api::organization.organization').findOne({ where: { slug: ORGANIZATION_SLUG } });
    if (!organization) throw new Error(`Organization ${ORGANIZATION_SLUG} was not found. Run the marketing seed first.`);
    const authenticatedRole = await app.db.query('plugin::users-permissions.role').findOne({ where: { type: 'authenticated' } });
    if (!authenticatedRole) throw new Error('The authenticated Users & Permissions role was not found.');

    await ensureDraftFixture(app, organization);

    for (const definition of users) {
      const user = await ensureUser(app, definition, authenticatedRole);
      await ensureMembership(app, organization, user, definition.role);
      console.log(`${definition.role}: ${definition.email}`);
    }
    console.log(`Dashboard users seeded for ${ORGANIZATION_SLUG}.`);
  } finally {
    await app.destroy();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
