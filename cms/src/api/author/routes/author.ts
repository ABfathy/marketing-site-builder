/**
 * author router.
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreRouter('api::author.author', {
  config: {
    find: {
      policies: ['global::reject-draft-status'],
    },
    findOne: {
      policies: ['global::reject-draft-status'],
    },
  },
});
