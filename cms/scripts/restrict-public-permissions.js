'use strict';

const { createStrapi, compileStrapi } = require('@strapi/strapi');
const { PUBLIC_DELIVERY_MODELS, restrictPublicPermissions } = require('./public-permissions');

async function main() {
  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();
  app.log.level = 'error';

  try {
    const removed = await restrictPublicPermissions(app, PUBLIC_DELIVERY_MODELS);
    console.log(`Removed ${removed} broad public CRUD permission link(s).`);
  } finally {
    await app.destroy();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
