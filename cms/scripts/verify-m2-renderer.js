'use strict';

const assert = require('node:assert/strict');

const cmsUrl = (process.env.M2_CMS_URL || 'http://127.0.0.1:1337').replace(/\/$/, '');

async function request(site) {
  const response = await fetch(`${cmsUrl}/api/delivery/sites/${site}/page?path=%2F`);
  const body = await response.json();
  assert.equal(response.status, 200, `${site} delivery should succeed`);
  return body.data;
}

function sectionKey(section) {
  if (section.__component === 'blocks.hero') return 'hero';
  if (section.__component === 'blocks.article-feed') return `feed:${section.anchorId}`;
  if (section.__component === 'blocks.image-banner') return 'image-banner';
  if (section.__component === 'blocks.event-feed') return 'event-feed';
  if (section.__component === 'blocks.people-feed') return 'people-feed';
  if (section.__component === 'blocks.faq-section') return 'faq';
  if (section.__component === 'blocks.newsletter-cta') return 'newsletter';
  return section.__component;
}

async function main() {
  const expected = {
    'atelier-demo': ['hero', 'feed:stories', 'feed:signals', 'feed:field-notes', 'image-banner', 'event-feed', 'people-feed', 'faq', 'newsletter'],
    'meridian-demo': ['hero', 'feed:stories', 'people-feed', 'image-banner', 'feed:field-notes', 'event-feed', 'feed:signals', 'faq', 'newsletter'],
    'signal-demo': ['hero', 'feed:stories', 'feed:signals', 'feed:field-notes', 'image-banner', 'event-feed', 'people-feed', 'faq', 'newsletter'],
  };

  const expectedTreatment = {
    'atelier-demo': 'atelier',
    'meridian-demo': 'meridian',
    'signal-demo': 'signal',
  };

  for (const [siteSlug, order] of Object.entries(expected)) {
    const data = await request(siteSlug);
    assert.equal(data.site.brandTheme.preset, siteSlug.replace('-demo', ''));
    assert.deepEqual(data.page.sections.map(sectionKey), order, `${siteSlug} must preserve CMS section order`);
    assert(data.page.sections.every((section) => section.designTreatment === expectedTreatment[siteSlug]), `${siteSlug} must seed an explicit section designTreatment`);
  }

  const atelier = await request('atelier-demo');
  const signal = await request('signal-demo');
  assert.equal(atelier.page.sections.find((section) => section.__component === 'blocks.hero').variant, 'full-bleed');
  assert.equal(signal.page.sections.find((section) => section.__component === 'blocks.hero').variant, 'orbit');
  assert.equal(atelier.page.sections.find((section) => section.__component === 'blocks.image-banner').width, 'full-width');
  const meridianBanner = (await request('meridian-demo')).page.sections.find((section) => section.__component === 'blocks.image-banner');
  assert.equal(meridianBanner.width, 'inset');
  assert.equal(signal.page.sections.find((section) => section.__component === 'blocks.newsletter-cta').layout, 'full-width');
  console.log('M2 CMS renderer checks passed: registered presets, section treatments, banner widths, all blocks, and authoritative section order.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
