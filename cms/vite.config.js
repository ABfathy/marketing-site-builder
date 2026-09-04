// Strapi passes this config to Vite for the admin development server.
// Keep the server available for HMR without opening a browser on every start.
module.exports = (config) => ({
  ...config,
  server: {
    ...config.server,
    open: false,
  },
});
