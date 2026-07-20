import { factories } from '@strapi/strapi';

export default factories.createCoreRouter('api::site.site', {
  config: {
    find: {
      policies: ['global::reject-draft-status'],
    },
    findOne: {
      policies: ['global::reject-draft-status'],
    },
  },
});
