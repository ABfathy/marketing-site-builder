export default {
  routes: [
    {
      method: 'GET',
      path: '/delivery/organizations',
      handler: 'api::organization.organization.delivery',
      config: { auth: false, policies: [] },
    },
    {
      method: 'GET',
      path: '/delivery/organizations/:organizationSlug',
      handler: 'api::organization.organization.deliveryOne',
      config: { auth: false, policies: [] },
    },
  ],
};
