import type { Core } from '@strapi/strapi';
import { runDueScheduledPublications } from '../src/api/scheduled-publication/services/scheduled-publication';

const tasks = {
  'scheduled-publications': {
    task: async ({ strapi }: { strapi: Core.Strapi }) => {
      const result = await runDueScheduledPublications(strapi);
      if (result.processed > 0) {
        strapi.log.info(`[scheduled-publication] processed=${result.processed} published=${result.published} failed=${result.failed}`);
      }
    },
    options: '* * * * *',
  },
};

export default tasks;
