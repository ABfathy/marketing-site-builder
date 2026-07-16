import type { Core } from '@strapi/strapi';
import { validatePageLifecycle } from './api/page/validation';

export default {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   *
   * This gives you an opportunity to extend code.
   */
  register(/* { strapi }: { strapi: Core.Strapi } */) {},

  /**
   * An asynchronous bootstrap function that runs before
   * your application gets started.
   *
   * This gives you an opportunity to set up your data model,
   * run jobs, or perform some special logic.
   */
  bootstrap({ strapi }: { strapi: Core.Strapi }) {
    strapi.db.lifecycles.subscribe({
      models: ['api::page.page'],
      beforeCreate: (event) => validatePageLifecycle(event, strapi),
      beforeUpdate: (event) => validatePageLifecycle(event, strapi),
    });
  },
};
