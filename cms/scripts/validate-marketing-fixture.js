'use strict';

const { themes } = require('../data/marketing-content');
const media = require('../data/marketing-media.json');

const ENUMS = {
  presentation: ['standard', 'technical', 'accented'],
  navigationVariant: ['standard', 'pill', 'compact'],
  brandMark: ['plain', 'accent-dots', 'accent-dot'],
  notePlacement: ['intro', 'bottom'],
  heroVariant: ['full-bleed', 'split', 'orbit'],
  articleLayout: ['grid', 'list', 'carousel', 'featured-stack'],
  eventLayout: ['list', 'tiles'],
  peopleLayout: ['circles', 'cards', 'list', 'meter'],
  imageBannerVariant: ['editorial', 'report', 'field-guide'],
  imageBannerWidth: ['full-width', 'inset'],
  imageBannerOverlay: ['dark', 'light'],
  newsletterLayout: ['split', 'centered', 'full-width'],
  heroHeadingTreatment: ['standard', 'accented'],
  heroImageTreatment: ['standard', 'outlined'],
  heroControlsTreatment: ['standard', 'framed'],
  articleCardTreatment: ['standard', 'technical', 'accented'],
  articleMetadataTreatment: ['standard', 'inline'],
  articleFeaturedTreatment: ['standard', 'stacked'],
  eventRowTreatment: ['standard', 'accented'],
  peopleCardTreatment: ['standard', 'technical', 'accented'],
  peopleMetricTreatment: ['standard', 'accented'],
  imagePatternTreatment: ['none', 'grid', 'rings'],
  imageBadgeTreatment: ['inline', 'floating', 'inline-floating'],
  faqQuestionTreatment: ['standard', 'accented'],
  faqIndicatorTreatment: ['plain', 'filled'],
  newsletterFormTreatment: ['standard', 'technical', 'accented'],
  newsletterQuoteTreatment: ['standard', 'editorial'],
};

const THEME_KEYS = ['backgroundColor', 'surfaceColor', 'surfaceAltColor', 'textColor', 'mutedTextColor', 'borderColor', 'primaryColor', 'accentColor', 'secondaryColor', 'headingFont', 'bodyFont', 'labelFont', 'radiusStyle'];
const APPROVED_FONTS = ['playfair-display', 'dm-sans', 'outfit', 'inter', 'syne', 'manrope', 'dm-mono', 'system'];
const COLOR_PATTERN = /^(?:#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([^;{}]+\))$/i;

const expected = {
  atelier: { articles: 16, authors: 6, events: 4, feeds: ['stories', 'signals', 'field-notes'], heroTitles: ['Architecture for the Living City', 'The Enduring Pull of Natural Materials', 'Coastal Towns Reimagined'], heroCta: 'Read the feature →' },
  meridian: { articles: 13, authors: 6, events: 4, feeds: ['stories', 'field-notes', 'signals'], heroTitles: ['The Coming Decade of Decentralised Infrastructure', 'Capital Flows in a Multipolar World', 'The Transition Economy and Its Hidden Costs'], heroCta: 'Read the full report →' },
  signal: { articles: 14, authors: 7, events: 4, feeds: ['stories', 'signals', 'field-notes'], heroTitles: ['The cities learning to breathe again', 'What happens when the grid gets local', 'A new language for making things'] },
};

const pageSectionOrder = (definition) => [
  'blocks.hero',
  ...definition.feeds.map(() => 'blocks.article-feed'),
  'blocks.image-banner',
  'blocks.event-feed',
  'blocks.people-feed',
  'blocks.faq-section',
  'blocks.newsletter-cta',
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertEnum(value, allowed, context) {
  assert(allowed.includes(value), `${context}: invalid value ${value}`);
}

function validateTheme(definition) {
  const expectation = expected[definition.key];
  assert(expectation, `Unexpected theme: ${definition.key}`);
  assert(definition.articles.length === expectation.articles, `${definition.key}: expected ${expectation.articles} articles`);
  assert(definition.authors.length === expectation.authors, `${definition.key}: expected ${expectation.authors} authors`);
  assert(definition.events.length === expectation.events, `${definition.key}: expected ${expectation.events} events`);
  assertEnum(definition.presentation, ENUMS.presentation, `${definition.key}: site presentation`);
  assert(definition.brandTheme && !('preset' in definition.brandTheme), `${definition.key}: brandTheme must not expose a preset selector`);
  THEME_KEYS.forEach((key) => assert(definition.brandTheme[key] != null, `${definition.key}: missing brandTheme token ${key}`));
  ['backgroundColor', 'surfaceColor', 'surfaceAltColor', 'textColor', 'mutedTextColor', 'borderColor', 'primaryColor', 'accentColor', 'secondaryColor'].forEach((key) => assert(COLOR_PATTERN.test(definition.brandTheme[key]), `${definition.key}: invalid brandTheme color ${key}`));
  ['headingFont', 'bodyFont', 'labelFont'].forEach((key) => assert(APPROVED_FONTS.includes(definition.brandTheme[key]), `${definition.key}: unapproved brandTheme font ${key}`));
  assert(['sharp', 'soft', 'pill'].includes(definition.brandTheme.radiusStyle), `${definition.key}: invalid brandTheme radiusStyle`);
  assertEnum(definition.navigationVariant, ENUMS.navigationVariant, `${definition.key}: navigation variant`);
  assertEnum(definition.navigationPresentation || definition.presentation, ENUMS.presentation, `${definition.key}: navigation presentation`);
  assertEnum(definition.navigationBrandMark || 'plain', ENUMS.brandMark, `${definition.key}: navigation brand mark`);
  assertEnum(definition.footer.presentation || definition.presentation, ENUMS.presentation, `${definition.key}: footer presentation`);
  assertEnum(definition.footer.brandMark || 'plain', ENUMS.brandMark, `${definition.key}: footer brand mark`);
  assertEnum(definition.footer.notePlacement || 'intro', ENUMS.notePlacement, `${definition.key}: footer note placement`);
  assertEnum(definition.hero.variant, ENUMS.heroVariant, `${definition.key}: hero variant`);
  definition.feeds.forEach((feed) => assertEnum(feed.layout, ENUMS.articleLayout, `${definition.key}: feed ${feed.anchorId} layout`));
  assertEnum(definition.imageBanner.variant, ENUMS.imageBannerVariant, `${definition.key}: image banner variant`);
  assertEnum(definition.imageBanner.width, ENUMS.imageBannerWidth, `${definition.key}: image banner width`);
  assertEnum(definition.imageBanner.overlay, ENUMS.imageBannerOverlay, `${definition.key}: image banner overlay`);
  assertEnum(definition.eventFeed.layout, ENUMS.eventLayout, `${definition.key}: event layout`);
  assertEnum(definition.peopleFeed.layout, ENUMS.peopleLayout, `${definition.key}: people layout`);
  assertEnum(definition.newsletter.layout, ENUMS.newsletterLayout, `${definition.key}: newsletter layout`);
  const sectionPresentation = (section) => section.presentation || definition.presentation;
  const assertPresentation = (section, context) => assertEnum(sectionPresentation(section), ENUMS.presentation, `${definition.key}: ${context} presentation`);
  assertPresentation(definition.hero, 'hero');
  assertEnum(definition.hero.headingTreatment || (sectionPresentation(definition.hero) === 'accented' ? 'accented' : 'standard'), ENUMS.heroHeadingTreatment, `${definition.key}: hero heading treatment`);
  assertEnum(definition.hero.imageTreatment || (sectionPresentation(definition.hero) !== 'standard' ? 'outlined' : 'standard'), ENUMS.heroImageTreatment, `${definition.key}: hero image treatment`);
  assertEnum(definition.hero.controlsTreatment || 'standard', ENUMS.heroControlsTreatment, `${definition.key}: hero controls treatment`);
  definition.feeds.forEach((feed) => {
    assertPresentation(feed, `feed ${feed.anchorId}`);
    assertEnum(feed.cardTreatment || sectionPresentation(feed), ENUMS.articleCardTreatment, `${definition.key}: feed ${feed.anchorId} card treatment`);
    assertEnum(feed.metadataTreatment || 'standard', ENUMS.articleMetadataTreatment, `${definition.key}: feed ${feed.anchorId} metadata treatment`);
    assertEnum(feed.featuredTreatment || (feed.layout === 'featured-stack' ? 'stacked' : 'standard'), ENUMS.articleFeaturedTreatment, `${definition.key}: feed ${feed.anchorId} featured treatment`);
  });
  assertPresentation(definition.imageBanner, 'image banner');
  assertEnum(definition.imageBanner.patternTreatment || (sectionPresentation(definition.imageBanner) === 'accented' ? 'grid' : 'none'), ENUMS.imagePatternTreatment, `${definition.key}: image banner pattern treatment`);
  assertEnum(definition.imageBanner.badgeTreatment || (sectionPresentation(definition.imageBanner) === 'accented' ? 'inline-floating' : 'inline'), ENUMS.imageBadgeTreatment, `${definition.key}: image banner badge treatment`);
  assertPresentation(definition.eventFeed, 'event feed');
  assertEnum(definition.eventFeed.rowTreatment || (sectionPresentation(definition.eventFeed) === 'accented' ? 'accented' : 'standard'), ENUMS.eventRowTreatment, `${definition.key}: event row treatment`);
  assertPresentation(definition.peopleFeed, 'people feed');
  assertEnum(definition.peopleFeed.cardTreatment || sectionPresentation(definition.peopleFeed), ENUMS.peopleCardTreatment, `${definition.key}: people card treatment`);
  assertEnum(definition.peopleFeed.metricTreatment || (sectionPresentation(definition.peopleFeed) === 'accented' ? 'accented' : 'standard'), ENUMS.peopleMetricTreatment, `${definition.key}: people metric treatment`);
  assertPresentation(definition.faq, 'FAQ');
  assertEnum(definition.faq.questionTreatment || (sectionPresentation(definition.faq) === 'accented' ? 'accented' : 'standard'), ENUMS.faqQuestionTreatment, `${definition.key}: FAQ question treatment`);
  assertEnum(definition.faq.indicatorTreatment || (sectionPresentation(definition.faq) === 'accented' ? 'filled' : 'plain'), ENUMS.faqIndicatorTreatment, `${definition.key}: FAQ indicator treatment`);
  assertPresentation(definition.newsletter, 'newsletter');
  assertEnum(definition.newsletter.formTreatment || sectionPresentation(definition.newsletter), ENUMS.newsletterFormTreatment, `${definition.key}: newsletter form treatment`);
  assertEnum(definition.newsletter.quoteTreatment || (definition.newsletter.quote ? 'editorial' : 'standard'), ENUMS.newsletterQuoteTreatment, `${definition.key}: newsletter quote treatment`);
  assert(definition.feeds.map((feed) => feed.anchorId).join('|') === expectation.feeds.join('|'), `${definition.key}: feed ordering changed`);
  assert(definition.hero.slides.map((slide) => slide.title).join('|') === expectation.heroTitles.join('|'), `${definition.key}: hero copy changed`);
  if (expectation.heroCta) assert(definition.hero.slides.every((slide) => slide.cta?.label === expectation.heroCta), `${definition.key}: hero slide CTAs are incomplete`);
  assert(definition.faq.items.length === 4, `${definition.key}: expected four FAQ items`);

  const articleSlugs = new Set();
  const authorSlugs = new Set();
  const eventSlugs = new Set();
  const referencedAssets = new Set();
  const rememberAsset = (key, context) => {
    assert(key && media[definition.key].assets[key], `${definition.key}: missing media ${key} for ${context}`);
    referencedAssets.add(key);
  };

  for (const item of definition.articles) {
    assert(!articleSlugs.has(item.slug), `${definition.key}: duplicate article slug ${item.slug}`);
    articleSlugs.add(item.slug);
    if (item.mediaKey) rememberAsset(item.mediaKey, `article ${item.slug}`);
  }
  for (const item of definition.authors) {
    assert(!authorSlugs.has(item.slug), `${definition.key}: duplicate author slug ${item.slug}`);
    authorSlugs.add(item.slug);
    if (item.mediaKey) rememberAsset(item.mediaKey, `author ${item.slug}`);
  }
  for (const item of definition.events) {
    assert(!eventSlugs.has(item.slug), `${definition.key}: duplicate event slug ${item.slug}`);
    eventSlugs.add(item.slug);
  }
  for (const slide of definition.hero.slides) {
    assert(slide.tag && slide.title && slide.description, `${definition.key}: hero slides require explicit copy`);
    assert(!Object.keys(slide).some((key) => key.endsWith('Override')), `${definition.key}: hero override fields are obsolete`);
    rememberAsset(slide.mediaKey, `hero ${slide.title}`);
    if (slide.articleSlug) assert(articleSlugs.has(slide.articleSlug), `${definition.key}: unknown hero article ${slide.articleSlug}`);
  }
  rememberAsset(definition.imageBanner.mediaKey, 'image banner');

  for (const feed of definition.feeds) {
    for (const slug of feed.articles) assert(articleSlugs.has(slug), `${definition.key}: unknown feed article ${slug}`);
    if (feed.featuredArticle) assert(articleSlugs.has(feed.featuredArticle), `${definition.key}: unknown featured article ${feed.featuredArticle}`);
  }
  for (const slug of definition.peopleFeed.people) assert(authorSlugs.has(slug), `${definition.key}: unknown people feed author ${slug}`);
  for (const slug of definition.eventFeed.events) assert(eventSlugs.has(slug), `${definition.key}: unknown event feed event ${slug}`);

  assert(['left', 'center', 'right'].includes(definition.linksAlignment), `${definition.key}: invalid navigation alignment`);
  const sectionAnchors = new Set(['top', ...definition.feeds.map((feed) => feed.anchorId), 'banner', 'events', 'people', 'faq', 'subscribe']);
  for (const item of definition.navigation) {
    if (item.href.startsWith('#')) assert(sectionAnchors.has(item.href.slice(1)), `${definition.key}: unknown navigation anchor ${item.href}`);
  }

  const assetKeys = Object.keys(media[definition.key].assets);
  assert(assetKeys.length === referencedAssets.size, `${definition.key}: every media asset must be explained by fixture content`);
  assert(assetKeys.every((key) => referencedAssets.has(key)), `${definition.key}: unused media asset detected`);
  assert(!JSON.stringify(definition).includes('"href":"#"'), `${definition.key}: bare # link remains in fixture`);
  assert(pageSectionOrder(definition).join('|') === ['blocks.hero', 'blocks.article-feed', 'blocks.article-feed', 'blocks.article-feed', 'blocks.image-banner', 'blocks.event-feed', 'blocks.people-feed', 'blocks.faq-section', 'blocks.newsletter-cta'].join('|'), `${definition.key}: page section hierarchy changed`);
}

assert(themes.length === 3, 'Expected exactly three marketing themes');
assert(new Set(themes.map((theme) => theme.key)).size === themes.length, 'Theme keys must be unique');
themes.forEach(validateTheme);
console.log('Marketing fixture validation passed for Atelier, Meridian, and Signal.');
