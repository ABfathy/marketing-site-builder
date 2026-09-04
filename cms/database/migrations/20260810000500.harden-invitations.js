'use strict';

const crypto = require('node:crypto');

async function hasColumn(knex, table, column) {
  return (await knex.schema.hasTable(table)) && Object.prototype.hasOwnProperty.call(await knex(table).columnInfo(), column);
}

module.exports = {
  async up(knex) {
    const table = 'dashboard_invitations';
    if (!(await knex.schema.hasTable(table))) return;
    if (!(await hasColumn(knex, table, 'status'))) await knex.schema.alterTable(table, (builder) => builder.string('status').nullable());
    if (!(await hasColumn(knex, table, 'invalidated_at'))) await knex.schema.alterTable(table, (builder) => builder.dateTime('invalidated_at').nullable());
    if (!(await hasColumn(knex, table, 'active_key'))) await knex.schema.alterTable(table, (builder) => builder.string('active_key').nullable());

    const acceptedBy = await knex.schema.hasTable('dashboard_invitations_accepted_by_lnk')
      ? await knex('dashboard_invitations_accepted_by_lnk').select('invitation_id', 'user_id')
      : [];
    const acceptedIds = new Set(acceptedBy.filter((row) => row.user_id != null).map((row) => row.invitation_id));
    const orgLinks = await knex.schema.hasTable('dashboard_invitations_organization_lnk')
      ? await knex('dashboard_invitations_organization_lnk').select('invitation_id', 'organization_id')
      : [];
    const organizations = new Map(orgLinks.map((row) => [row.invitation_id, row.organization_id]));
    const rows = await knex(table).select('id', 'email', 'accepted_at', 'status', 'created_at');
    const active = new Map();
    for (const row of rows) {
      if (acceptedIds.has(row.id)) {
        await knex(table).where({ id: row.id }).update({ status: 'accepted', active_key: null });
        continue;
      }
      if (row.accepted_at != null) {
        await knex(table).where({ id: row.id }).update({ status: 'invalidated', invalidated_at: row.accepted_at, active_key: null });
        continue;
      }
      const email = String(row.email || '').trim().toLowerCase();
      const organizationId = organizations.get(row.id);
      if (!email || organizationId == null) throw new Error(`[invitation migration] Invitation ${row.id} has no Organization or email.`);
      const activeKey = crypto.createHash('sha256').update(`${organizationId}:${email}`).digest('hex');
      const previous = active.get(activeKey);
      if (previous) {
        const previousDate = new Date(previous.created_at || 0).getTime();
        const currentDate = new Date(row.created_at || 0).getTime();
        const older = previousDate <= currentDate ? previous : row;
        await knex(table).where({ id: older.id }).update({ status: 'invalidated', invalidated_at: new Date(), active_key: null });
        active.set(activeKey, older.id === row.id ? previous : row);
      } else {
        await knex(table).where({ id: row.id }).update({ status: 'pending', active_key: activeKey });
        active.set(activeKey, row);
      }
    }
    try {
      await knex.schema.alterTable(table, (builder) => builder.unique(['active_key'], 'dashboard_invitations_active_key_unique'));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!/already exists|duplicate|already defined/i.test(message)) throw error;
    }
  },

  async down() {},
};
