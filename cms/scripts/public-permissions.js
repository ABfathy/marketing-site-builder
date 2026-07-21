'use strict';

const PUBLIC_DELIVERY_MODELS = ['site', 'page', 'article', 'author', 'category', 'event'];

async function restrictPublicPermissions(strapi, models = PUBLIC_DELIVERY_MODELS) {
  const publicRole = await strapi.query('plugin::users-permissions.role').findOne({ where: { type: 'public' } });
  if (!publicRole) throw new Error('The Strapi public role does not exist.');

  const actions = models.flatMap((model) => [
    `api::${model}.${model}.find`,
    `api::${model}.${model}.findOne`,
  ]);
  const permissionIds = await strapi.db.connection('up_permissions').whereIn('action', actions).pluck('id');
  if (!permissionIds.length) return 0;

  return strapi.db
    .connection('up_permissions_role_lnk')
    .where({ role_id: publicRole.id })
    .whereIn('permission_id', permissionIds)
    .del();
}

module.exports = { PUBLIC_DELIVERY_MODELS, restrictPublicPermissions };
