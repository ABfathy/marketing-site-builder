'use strict';

const { randomUUID } = require('node:crypto');

const SECTION_TABLES = [
  'components_marketing_heroes',
  'components_marketing_article_feeds',
  'components_marketing_event_feeds',
  'components_marketing_people_feeds',
  'components_marketing_image_banners',
  'components_marketing_faq_sections',
  'components_marketing_newsletter_ctas',
];

async function addAndBackfill(knex, tableName) {
  if (!(await knex.schema.hasTable(tableName))) return;
  if (!(await knex.schema.hasColumn(tableName, 'section_id'))) {
    await knex.schema.alterTable(tableName, (table) => {
      table.string('section_id', 96).nullable();
    });
  }

  const rows = await knex(tableName).select('id').whereNull('section_id');
  for (const row of rows) {
    await knex(tableName)
      .where({ id: row.id })
      .update({ section_id: randomUUID() });
  }
}

module.exports = {
  async up(knex) {
    for (const tableName of SECTION_TABLES) await addAndBackfill(knex, tableName);
  },

  async down() {},
};
