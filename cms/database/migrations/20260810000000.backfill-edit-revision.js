'use strict';

async function backfillTable(knex, tableName) {
  if (!(await knex.schema.hasTable(tableName))) return;
  if (!(await knex.schema.hasColumn(tableName, 'edit_revision'))) return;
  await knex(tableName).whereNull('edit_revision').update({ edit_revision: 0 });
}

module.exports = {
  async up(knex) {
    // The migration also runs on a fresh database before Strapi creates the
    // content tables, so missing tables/columns are intentionally ignored.
    await backfillTable(knex, 'pages');
    await backfillTable(knex, 'sites');
  },

  // Backfilling NULLs is not reversible without losing later edits.
  async down() {},
};
