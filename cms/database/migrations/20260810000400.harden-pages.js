'use strict';

const PAGE_LINK_TABLES = ['pages_site_lnk', 'pages_site_links'];

async function hasColumn(knex, table, column) {
  if (!(await knex.schema.hasTable(table))) return false;
  return (await knex(table).columnInfo()).hasOwnProperty(column);
}

async function addIndex(knex, table, columns, name, unique = false) {
  try {
    await knex.schema.alterTable(table, (builder) => {
      if (unique) builder.unique(columns, name);
      else builder.index(columns, name);
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/already exists|duplicate|already defined/i.test(message)) throw error;
  }
}

module.exports = {
  async up(knex) {
    if (!(await knex.schema.hasTable('pages'))) return;

    if (!(await hasColumn(knex, 'pages', 'site_id'))) {
      await knex.schema.alterTable('pages', (table) => table.integer('site_id').nullable());
    }

    // Resolve the legacy table name explicitly rather than relying on a
    // truthy Promise.
    let linkTable = null;
    for (const candidate of PAGE_LINK_TABLES) {
      if (await knex.schema.hasTable(candidate)) { linkTable = candidate; break; }
    }
    if (linkTable) {
      const rows = await knex(linkTable).select('page_id', 'site_id').orderBy('id', 'asc');
      const byPage = new Map();
      for (const row of rows) {
        const values = byPage.get(row.page_id) || new Set();
        if (row.site_id != null) values.add(String(row.site_id));
        byPage.set(row.page_id, values);
      }
      for (const [pageId, sites] of byPage) {
        if (sites.size !== 1) throw new Error(`[pages migration] Page ${pageId} has ${sites.size} Sites; refusing to choose one.`);
        const existing = await knex('pages').where({ id: pageId }).first('site_id');
        if (existing && existing.site_id != null && String(existing.site_id) !== [...sites][0]) {
          throw new Error(`[pages migration] Page ${pageId} has conflicting site_id values.`);
        }
        await knex('pages').where({ id: pageId }).update({ site_id: Number([...sites][0]) });
      }
    }

    const pages = await knex('pages').select('id', 'site_id', 'locale', 'path');
    const seen = new Map();
    for (const page of pages) {
      if (page.site_id == null) throw new Error(`[pages migration] Page ${page.id} has no Site.`);
      if (typeof page.path !== 'string' || !page.path.trim()) throw new Error(`[pages migration] Page ${page.id} has no path.`);
      let path = page.path.trim();
      if (!path.startsWith('/')) path = `/${path}`;
      if (path.length > 1) path = path.replace(/\/+$/, '');
      const key = `${page.site_id}:${page.locale || 'en'}:${path}`;
      const previous = seen.get(key);
      if (previous && String(previous.documentId) !== String(page.document_id)) {
        throw new Error(`[pages migration] Normalized path collision between Pages ${previous.id} and ${page.id} (${key}).`);
      }
      seen.set(key, { id: page.id, documentId: page.document_id });
      if (path !== page.path) await knex('pages').where({ id: page.id }).update({ path });
    }

    await knex.schema.alterTable('pages', (table) => table.integer('site_id').notNullable().alter());

    const client = String(knex.client.config.client || '').toLowerCase();
    try {
      if (client.includes('sqlite') || client.includes('postgres')) {
        await knex.raw('CREATE UNIQUE INDEX IF NOT EXISTS pages_site_locale_path_unique ON pages (site_id, locale, path) WHERE published_at IS NULL');
        await knex.raw('CREATE UNIQUE INDEX IF NOT EXISTS pages_site_locale_path_published_unique ON pages (site_id, locale, path) WHERE published_at IS NOT NULL');
      } else {
        // MySQL has no partial indexes. Generated nullable slots enforce one
        // draft and one published row per Page identity independently.
        await knex.raw('ALTER TABLE pages ADD COLUMN page_identity_draft TINYINT GENERATED ALWAYS AS (IF(published_at IS NULL, 1, NULL)) STORED');
        await knex.raw('ALTER TABLE pages ADD COLUMN page_identity_published TINYINT GENERATED ALWAYS AS (IF(published_at IS NOT NULL, 1, NULL)) STORED');
        await addIndex(knex, 'pages', ['site_id', 'locale', 'path', 'page_identity_draft'], 'pages_site_locale_path_draft_unique', true);
        await addIndex(knex, 'pages', ['site_id', 'locale', 'path', 'page_identity_published'], 'pages_site_locale_path_published_unique', true);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!/already exists|duplicate|already defined/i.test(message)) throw error;
    }
    try {
      await knex.schema.alterTable('pages', (table) => {
        table.foreign('site_id', 'pages_site_id_fk').references('id').inTable('sites').onDelete('CASCADE');
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!/already exists|duplicate|already defined/i.test(message)) throw error;
    }
    if (linkTable) await knex.schema.dropTableIfExists(linkTable);
  },

  async down() {},
};
