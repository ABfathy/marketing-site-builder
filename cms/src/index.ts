import type { Core } from '@strapi/strapi';
import { validatePageDocument } from './api/page/validation';

export default {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   *
   * This gives you an opportunity to extend code.
   */
  register({ strapi }: { strapi: Core.Strapi }) {
    strapi.documents.use(async (context, next) => {
      if (
        context.uid !== 'api::page.page' ||
        (context.action !== 'create' &&
          context.action !== 'update' &&
          context.action !== 'publish')
      ) {
        return next();
      }

      await validatePageDocument(context, strapi);
      return next();
    });
  },
};
