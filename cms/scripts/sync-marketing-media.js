'use strict';

const fs = require('fs-extra');
const path = require('path');
const { spawnSync } = require('child_process');
const marketingMedia = require('../data/marketing-media.json');

const cmsRoot = path.join(__dirname, '..');
const uploadsRoot = path.join(cmsRoot, 'data', 'uploads', 'marketing');
const force = process.argv.includes('--force');

function downloadUrl(url) {
  if (!url.includes('images.unsplash.com')) return url;
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}fm=jpg`;
}

async function downloadAsset(siteKey, assetKey, asset) {
  const siteDirectory = path.join(uploadsRoot, siteKey);
  const filepath = path.join(siteDirectory, asset.filename);
  await fs.ensureDir(siteDirectory);

  if (!force && (await fs.pathExists(filepath))) {
    const stats = await fs.stat(filepath);
    if (stats.size > 0) {
      console.log(`Using existing ${siteKey}/${asset.filename}`);
      return;
    }
  }

  const response = await fetch(downloadUrl(asset.url), {
    headers: { 'user-agent': 'marketing-site-builder-media-sync/1.0' },
  });

  if (!response.ok) {
    throw new Error(`Could not download ${siteKey}/${assetKey}: ${response.status} ${response.statusText}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  await fs.writeFile(filepath, buffer);
  console.log(`Downloaded ${siteKey}/${asset.filename} (${buffer.length} bytes)`);
}

async function main() {
  for (const [siteKey, siteDefinition] of Object.entries(marketingMedia)) {
    for (const [assetKey, asset] of Object.entries(siteDefinition.assets)) {
      await downloadAsset(siteKey, assetKey, asset);
    }
  }

  const seed = spawnSync(process.execPath, [path.join(__dirname, 'seed-marketing.js')], {
    cwd: cmsRoot,
    env: process.env,
    stdio: 'inherit',
  });

  if (seed.status !== 0) {
    process.exit(seed.status || 1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
