'use strict';

module.exports = {
  async up(knex) {
    const tableName = 'dashboard_edit_locks';
    if (!(await knex.schema.hasTable(tableName))) return;

    // These are ephemeral leases. Clearing them prevents a pre-migration
    // numeric page-section key from being treated as a current stable-id
    // lease after the editor contract changes.
    await knex(tableName).del();

    const columnsToRemove = [];
    for (const columnName of ['session_id', 'token_hash']) {
      if (await knex.schema.hasColumn(tableName, columnName)) columnsToRemove.push(columnName);
    }
    if (!columnsToRemove.length) return;

    await knex.schema.alterTable(tableName, (table) => {
      for (const columnName of columnsToRemove) table.dropColumn(columnName);
    });
  },

  async down() {},
};
