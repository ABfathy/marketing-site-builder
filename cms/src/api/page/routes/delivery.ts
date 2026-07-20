export default {
  routes: [
    {
      method: 'GET',
      path: '/delivery/sites/:siteSlug/page',
      handler: 'api::page.page.delivery',
      config: {
        auth: false,
        policies: [],
      },
    },
  ],
};
