export default {
  routes: [
    {
      method: 'GET',
      path: '/delivery/sites/:siteSlug',
      handler: 'api::site.site.delivery',
      config: {
        auth: false,
        policies: [],
      },
    },
  ],
};
