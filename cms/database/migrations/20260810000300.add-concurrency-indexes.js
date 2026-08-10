'use strict';

async function addIndex(knex, tableName, columns, name, unique = false) {
  if (!(await knex.schema.hasTable(tableName))) return;
  try {
    await knex.schema.alterTable(tableName, (table) => {
      if (unique) table.unique(columns, name);
      else table.index(columns, name);
    });
  } catch (error) {
    // The application previously created the lock indexes during bootstrap.
    // Existing databases may therefore already have them when this migration
    // first runs; only that idempotent case is safe to ignore.
    const message = error instanceof Error ? error.message : String(error);
    if (!/already exists|duplicate|already defined/i.test(message)) throw error;
  }
}

module.exports = {
  async up(knex) {
    await addIndex(
      knex,
      'dashboard_edit_locks',
      ['lock_key'],
      'dashboard_edit_locks_lock_key_unique',
      true,
    );
    await addIndex(
      knex,
      'dashboard_edit_locks',
      ['resource_type', 'resource_document_id', 'locale', 'expires_at'],
      'dashboard_edit_locks_scope_expiry_index',
    );
    await addIndex(
      knex,
      'scheduled_publications',
      ['page_document_id', 'locale', 'status', 'scheduled_at'],
      'scheduled_publications_page_status_scheduled_at_index',
    );
    await addIndex(
      knex,
      'scheduled_publications',
      ['status', 'locked_at'],
      'scheduled_publications_status_locked_at_index',
    );
    await addIndex(
      knex,
      'scheduled_publications',
      ['site_document_id', 'status', 'scheduled_at'],
      'scheduled_publications_site_status_scheduled_at_index',
    );
  },

  async down() {},
};
