'use strict';

const { themes } = require('../data/marketing-content');
const media = require('../data/marketing-media.json');

const ENUMS = {
  sectionDesignTreatment: ['generic', 'atelier', 'meridian', 'signal'],
  navigationVariant: ['standard', 'pill'],
  heroVariant: ['full-bleed', 'split', 'orbit'],
  articleLayout: ['grid', 'list', 'carousel', 'featured-stack'],
  eventLayout: ['list', 'tiles'],
  peopleLayout: ['circles', 'cards', 'list', 'meter'],
  imageBannerVariant: ['editorial', 'report', 'field-guide'],
  imageBannerWidth: ['full-width', 'inset'],
  imageBannerOverlay: ['dark', 'light'],
  newsletterLayout: ['split', 'centered', 'full-width'],
};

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
  assertEnum(definition.sectionDesignTreatment, ENUMS.sectionDesignTreatment, `${definition.key}: section design treatment`);
  assertEnum(definition.navigationVariant, ENUMS.navigationVariant, `${definition.key}: navigation variant`);
  assertEnum(definition.hero.variant, ENUMS.heroVariant, `${definition.key}: hero variant`);
  definition.feeds.forEach((feed) => assertEnum(feed.layout, ENUMS.articleLayout, `${definition.key}: feed ${feed.anchorId} layout`));
  assertEnum(definition.imageBanner.variant, ENUMS.imageBannerVariant, `${definition.key}: image banner variant`);
  assertEnum(definition.imageBanner.width, ENUMS.imageBannerWidth, `${definition.key}: image banner width`);
  assertEnum(definition.imageBanner.overlay, ENUMS.imageBannerOverlay, `${definition.key}: image banner overlay`);
  assertEnum(definition.eventFeed.layout, ENUMS.eventLayout, `${definition.key}: event layout`);
  assertEnum(definition.peopleFeed.layout, ENUMS.peopleLayout, `${definition.key}: people layout`);
  assertEnum(definition.newsletter.layout, ENUMS.newsletterLayout, `${definition.key}: newsletter layout`);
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
  assert(['standard', 'pill'].includes(definition.navigationVariant), `${definition.key}: invalid navigation variant`);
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
