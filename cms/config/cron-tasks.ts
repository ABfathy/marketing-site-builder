import type { Core } from '@strapi/strapi';
import { runDueScheduledPublications } from '../src/api/scheduled-publication/services/scheduled-publication';
import { purgeExpiredEditLocks } from '../src/utils/dashboard-locks';
import { processOutboxBatch } from '../src/utils/outbox';
import { purgeExpiredUploadRateWindows } from '../src/utils/upload-security';

const tasks = {
  'scheduled-publications': {
    task: async ({ strapi }: { strapi: Core.Strapi }) => {
      try {
        const outbox = await processOutboxBatch(strapi);
        if (outbox.processed > 0) {
          strapi.log.info(`[outbox] processed=${outbox.processed} succeeded=${outbox.succeeded} retried=${outbox.retried} failed=${outbox.failed}`);
        }
        const result = await runDueScheduledPublications(strapi);
        if (result.processed > 0) {
          strapi.log.info(`[scheduled-publication] processed=${result.processed} published=${result.published} failed=${result.failed}`);
        }
      } finally {
        try {
          const purgedLocks = await purgeExpiredEditLocks(strapi);
          if (purgedLocks > 0) strapi.log.info(`[dashboard-locks] purged=${purgedLocks}`);
          const purgedUploadWindows = await purgeExpiredUploadRateWindows(strapi);
          if (purgedUploadWindows > 0) strapi.log.info(`[upload-rate] purged=${purgedUploadWindows}`);
        } catch (error) {
          strapi.log.warn(`[dashboard-locks] Expired-lock cleanup failed: ${error instanceof Error ? error.message : 'unknown error'}.`);
        }
      }
    },
    options: '* * * * *',
  },
};

export default tasks;
