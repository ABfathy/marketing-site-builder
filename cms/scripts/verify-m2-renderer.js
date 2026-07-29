'use strict';

const assert = require('node:assert/strict');

const cmsUrl = (process.env.M2_CMS_URL || 'http://127.0.0.1:1337').replace(/\/$/, '');

async function request(site, locale = 'en') {
  const response = await fetch(`${cmsUrl}/api/delivery/sites/${site}/page?path=%2F&locale=${locale}`);
  const body = await response.json();
  assert.equal(response.status, 200, `${site} delivery should succeed`);
  return body.data;
}

const THEME_FIELDS = [
  'backgroundColor',
  'surfaceColor',
  'surfaceAltColor',
  'textColor',
  'mutedTextColor',
  'borderColor',
  'primaryColor',
  'accentColor',
  'secondaryColor',
  'headingFont',
  'bodyFont',
  'labelFont',
  'radiusStyle',
];

const SECTION_FIELDS = {
  'blocks.hero': ['presentation', 'variant', 'headingTreatment', 'imageTreatment', 'controlsTreatment'],
  'blocks.article-feed': ['presentation', 'source', 'layout', 'cardTreatment', 'metadataTreatment', 'featuredTreatment'],
  'blocks.event-feed': ['presentation', 'layout', 'rowTreatment'],
  'blocks.people-feed': ['presentation', 'layout', 'cardTreatment', 'metricTreatment'],
  'blocks.image-banner': ['presentation', 'variant', 'width', 'overlay', 'patternTreatment', 'badgeTreatment'],
  'blocks.faq-section': ['presentation', 'questionTreatment', 'indicatorTreatment'],
  'blocks.newsletter-cta': ['presentation', 'layout', 'formTreatment', 'quoteTreatment'],
};

function assertThemeAndSectionConfiguration(data, siteSlug, locale) {
  assert(data.site.brandTheme, `${siteSlug}/${locale} must deliver the global Site brand theme`);
  THEME_FIELDS.forEach((field) => {
    assert.notEqual(data.site.brandTheme[field], undefined, `${siteSlug}/${locale} theme is missing ${field}`);
    assert.notEqual(data.site.brandTheme[field], null, `${siteSlug}/${locale} theme has null ${field}`);
  });

  assert(data.site.navigation, `${siteSlug}/${locale} must deliver navigation configuration`);
  ['variant', 'presentation', 'brandMark', 'accentRule', 'linksAlignment'].forEach((field) => {
    assert.notEqual(data.site.navigation[field], undefined, `${siteSlug}/${locale} navigation is missing ${field}`);
  });
  assert(data.site.footer, `${siteSlug}/${locale} must deliver footer configuration`);
  ['presentation', 'brandMark', 'notePlacement'].forEach((field) => {
    assert.notEqual(data.site.footer[field], undefined, `${siteSlug}/${locale} footer is missing ${field}`);
  });

  data.page.sections.forEach((section) => {
    const requiredFields = SECTION_FIELDS[section.__component];
    assert(requiredFields, `${siteSlug}/${locale} has an unsupported section ${section.__component}`);
    requiredFields.forEach((field) => {
      assert.notEqual(section[field], undefined, `${siteSlug}/${locale} ${section.__component} is missing ${field}`);
      assert.notEqual(section[field], null, `${siteSlug}/${locale} ${section.__component} has null ${field}`);
    });
    assert.equal('designTreatment' in section, false, `${siteSlug}/${locale} must not expose legacy section treatments`);
  });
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
    atelier: ['hero', 'feed:stories', 'feed:signals', 'feed:field-notes', 'image-banner', 'event-feed', 'people-feed', 'faq', 'newsletter'],
    meridian: ['hero', 'feed:stories', 'people-feed', 'image-banner', 'feed:field-notes', 'event-feed', 'feed:signals', 'faq', 'newsletter'],
    signal: ['hero', 'feed:stories', 'feed:signals', 'feed:field-notes', 'image-banner', 'event-feed', 'people-feed', 'faq', 'newsletter'],
  };

  const expectedPresentation = {
    atelier: 'standard',
    meridian: 'technical',
    signal: 'accented',
  };

  for (const [siteSlug, order] of Object.entries(expected)) {
    for (const locale of ['en', 'ar']) {
      const data = await request(siteSlug, locale);
      assert.deepEqual(data.page.sections.map(sectionKey), order, `${siteSlug}/${locale} must preserve CMS section order`);
      assert(data.page.sections.every((section) => section.presentation === expectedPresentation[siteSlug]), `${siteSlug}/${locale} must seed an explicit neutral presentation`);
      assertThemeAndSectionConfiguration(data, siteSlug, locale);
    }
  }

  const atelier = await request('atelier');
  const signal = await request('signal');
  assert.equal(atelier.page.sections.find((section) => section.__component === 'blocks.hero').variant, 'full-bleed');
  assert.equal(signal.page.sections.find((section) => section.__component === 'blocks.hero').variant, 'orbit');
  assert.equal(atelier.page.sections.find((section) => section.__component === 'blocks.image-banner').width, 'full-width');
  const meridianBanner = (await request('meridian')).page.sections.find((section) => section.__component === 'blocks.image-banner');
  assert.equal(meridianBanner.width, 'inset');
  assert.equal(signal.page.sections.find((section) => section.__component === 'blocks.newsletter-cta').layout, 'full-width');
  console.log('M2 CMS renderer checks passed: site tokens, neutral presentations, banner widths, all blocks, and authoritative section order.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
