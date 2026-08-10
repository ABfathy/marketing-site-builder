'use strict';

const fs = require('fs-extra');
const path = require('path');
const mime = require('mime-types');
const { createStrapi, compileStrapi } = require('@strapi/strapi');
const { themes } = require('../data/marketing-content');
const { translations } = require('../data/marketing-content-ar');
const marketingMedia = require('../data/marketing-media.json');
const { PUBLIC_DELIVERY_MODELS, restrictPublicPermissions } = require('./public-permissions');

const UIDS = {
  organization: 'api::organization.organization',
  site: 'api::site.site',
  page: 'api::page.page',
  article: 'api::article.article',
  author: 'api::author.author',
  category: 'api::category.category',
  event: 'api::event.event',
};

const DEFAULT_LOCALE = 'en';
const ARABIC_LOCALE = 'ar';

const REMOVED_ARTICLE_BODY_COMPONENTS = ['shared.media', 'shared.rich-text'];
const NAVIGATION_ALIGNMENTS = new Set(['left', 'center', 'right']);
const ENUMS = {
  presentation: new Set(['standard', 'technical', 'accented']),
  heroHeadingTreatment: new Set(['standard', 'accented']),
  heroImageTreatment: new Set(['standard', 'outlined']),
  heroControlsTreatment: new Set(['standard', 'framed']),
  articleCardTreatment: new Set(['standard', 'technical', 'accented']),
  articleMetadataTreatment: new Set(['standard', 'inline']),
  articleFeaturedTreatment: new Set(['standard', 'stacked']),
  eventRowTreatment: new Set(['standard', 'accented']),
  peopleCardTreatment: new Set(['standard', 'technical', 'accented']),
  peopleMetricTreatment: new Set(['standard', 'accented']),
  imagePatternTreatment: new Set(['none', 'grid', 'rings']),
  imageBadgeTreatment: new Set(['inline', 'floating', 'inline-floating']),
  faqQuestionTreatment: new Set(['standard', 'accented']),
  faqIndicatorTreatment: new Set(['plain', 'filled']),
  newsletterFormTreatment: new Set(['standard', 'technical', 'accented']),
  newsletterQuoteTreatment: new Set(['standard', 'editorial']),
  navigationVariant: new Set(['standard', 'pill', 'compact']),
  brandMark: new Set(['plain', 'accent-dots', 'accent-dot']),
  notePlacement: new Set(['intro', 'bottom']),
  heroVariant: new Set(['full-bleed', 'split', 'orbit']),
  articleLayout: new Set(['grid', 'list', 'carousel', 'featured-stack']),
  eventLayout: new Set(['list', 'tiles']),
  peopleLayout: new Set(['circles', 'cards', 'list', 'meter']),
  imageBannerVariant: new Set(['editorial', 'report', 'field-guide']),
  imageBannerWidth: new Set(['full-width', 'inset']),
  imageBannerOverlay: new Set(['dark', 'light']),
  newsletterLayout: new Set(['split', 'centered', 'full-width']),
};

function relation(document) {
  return document?.documentId || document?.id;
}

function connect(document) {
  return document ? { connect: [relation(document)] } : null;
}

function connectMany(documents) {
  return { connect: documents.map(relation) };
}

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function assertFixture(definition, mediaDefinition) {
  const referencedAssets = new Set();
  const assertEnum = (value, allowed, context) => {
    if (!allowed.has(value)) throw new Error(`Invalid ${context} for ${definition.key}: ${value}.`);
  };

  assertEnum(definition.presentation || 'standard', ENUMS.presentation, 'site presentation');
  assertEnum(definition.navigationVariant || 'standard', ENUMS.navigationVariant, 'navigation variant');
  assertEnum(definition.navigationPresentation || definition.presentation || 'standard', ENUMS.presentation, 'navigation presentation');
  assertEnum(definition.navigationBrandMark || 'plain', ENUMS.brandMark, 'navigation brand mark');
  assertEnum(definition.footer.presentation || definition.presentation || 'standard', ENUMS.presentation, 'footer presentation');
  assertEnum(definition.footer.brandMark || 'plain', ENUMS.brandMark, 'footer brand mark');
  assertEnum(definition.footer.notePlacement || 'intro', ENUMS.notePlacement, 'footer note placement');
  assertEnum(definition.hero.variant, ENUMS.heroVariant, 'hero variant');
  assertEnum(definition.hero.headingTreatment || (definition.presentation === 'accented' ? 'accented' : 'standard'), ENUMS.heroHeadingTreatment, 'hero heading treatment');
  assertEnum(definition.hero.imageTreatment || (definition.presentation !== 'standard' ? 'outlined' : 'standard'), ENUMS.heroImageTreatment, 'hero image treatment');
  assertEnum(definition.hero.controlsTreatment || 'standard', ENUMS.heroControlsTreatment, 'hero controls treatment');
  definition.feeds.forEach((feed) => {
    assertEnum(feed.layout, ENUMS.articleLayout, `feed ${feed.anchorId} layout`);
    assertEnum(feed.cardTreatment || feed.presentation || definition.presentation || 'standard', ENUMS.articleCardTreatment, `feed ${feed.anchorId} card treatment`);
    assertEnum(feed.metadataTreatment || 'standard', ENUMS.articleMetadataTreatment, `feed ${feed.anchorId} metadata treatment`);
    assertEnum(feed.featuredTreatment || (feed.layout === 'featured-stack' ? 'stacked' : 'standard'), ENUMS.articleFeaturedTreatment, `feed ${feed.anchorId} featured treatment`);
  });
  assertEnum(definition.imageBanner.variant, ENUMS.imageBannerVariant, 'image banner variant');
  assertEnum(definition.imageBanner.width || 'full-width', ENUMS.imageBannerWidth, 'image banner width');
  assertEnum(definition.imageBanner.overlay, ENUMS.imageBannerOverlay, 'image banner overlay');
  assertEnum(definition.imageBanner.patternTreatment || (definition.presentation === 'accented' ? 'grid' : 'none'), ENUMS.imagePatternTreatment, 'image banner pattern treatment');
  assertEnum(definition.imageBanner.badgeTreatment || (definition.presentation === 'accented' ? 'inline-floating' : 'inline'), ENUMS.imageBadgeTreatment, 'image banner badge treatment');
  assertEnum(definition.eventFeed.layout, ENUMS.eventLayout, 'event layout');
  assertEnum(definition.eventFeed.rowTreatment || (definition.presentation === 'accented' ? 'accented' : 'standard'), ENUMS.eventRowTreatment, 'event row treatment');
  assertEnum(definition.peopleFeed.layout, ENUMS.peopleLayout, 'people layout');
  assertEnum(definition.peopleFeed.cardTreatment || definition.presentation || 'standard', ENUMS.peopleCardTreatment, 'people card treatment');
  assertEnum(definition.peopleFeed.metricTreatment || (definition.presentation === 'accented' ? 'accented' : 'standard'), ENUMS.peopleMetricTreatment, 'people metric treatment');
  assertEnum(definition.faq.questionTreatment || (definition.presentation === 'accented' ? 'accented' : 'standard'), ENUMS.faqQuestionTreatment, 'FAQ question treatment');
  assertEnum(definition.faq.indicatorTreatment || (definition.presentation === 'accented' ? 'filled' : 'plain'), ENUMS.faqIndicatorTreatment, 'FAQ indicator treatment');
  assertEnum(definition.newsletter.layout, ENUMS.newsletterLayout, 'newsletter layout');
  assertEnum(definition.newsletter.formTreatment || definition.presentation || 'standard', ENUMS.newsletterFormTreatment, 'newsletter form treatment');
  assertEnum(definition.newsletter.quoteTreatment || (definition.newsletter.quote ? 'editorial' : 'standard'), ENUMS.newsletterQuoteTreatment, 'newsletter quote treatment');

  const rememberAsset = (mediaKey, context) => {
    if (!mediaKey) return;
    if (!mediaDefinition.assets[mediaKey]) {
      throw new Error(`Missing media asset ${definition.key}/${mediaKey} referenced by ${context}.`);
    }
    referencedAssets.add(mediaKey);
  };

  definition.articles.forEach((item) => rememberAsset(item.mediaKey, `article ${item.slug}`));
  definition.authors.forEach((item) => rememberAsset(item.mediaKey, `author ${item.slug}`));
  definition.hero.slides.forEach((item) => rememberAsset(item.mediaKey, `hero slide ${item.title}`));
  rememberAsset(definition.imageBanner.mediaKey, 'image banner');

  const assetKeys = Object.keys(mediaDefinition.assets);
  const unusedAssets = assetKeys.filter((key) => !referencedAssets.has(key));
  if (unusedAssets.length) {
    throw new Error(`Unreferenced media for ${definition.key}: ${unusedAssets.join(', ')}`);
  }

  const articleSlugs = new Set(definition.articles.map((item) => item.slug));
  const authorSlugs = new Set(definition.authors.map((item) => item.slug));
  const eventSlugs = new Set(definition.events.map((item) => item.slug));
  const assertReference = (value, set, context) => {
    if (value && !set.has(value)) throw new Error(`Unknown ${context}: ${value}`);
  };

  definition.hero.slides.forEach((item) => assertReference(item.articleSlug, articleSlugs, 'hero article'));
  definition.feeds.forEach((feed) => {
    feed.articles.forEach((slug) => assertReference(slug, articleSlugs, `feed article in ${feed.anchorId}`));
    assertReference(feed.featuredArticle, articleSlugs, `featured article in ${feed.anchorId}`);
  });
  definition.peopleFeed.people.forEach((slug) => assertReference(slug, authorSlugs, 'people feed author'));
  definition.eventFeed.events.forEach((slug) => assertReference(slug, eventSlugs, 'event feed event'));

  if (!NAVIGATION_ALIGNMENTS.has(definition.linksAlignment)) {
    throw new Error(`Invalid navigation alignment for ${definition.key}: ${definition.linksAlignment}.`);
  }

  const sectionAnchors = new Set([
    'top',
    ...definition.feeds.map((feed) => feed.anchorId),
    'banner',
    'events',
    'people',
    'faq',
    'subscribe',
  ]);
  definition.navigation.forEach((item) => {
    if (item.href.startsWith('#') && !sectionAnchors.has(item.href.slice(1))) {
      throw new Error(`Unknown navigation anchor for ${definition.key}: ${item.href}.`);
    }
  });
}

async function findOne(uid, where) {
  const model = strapi.getModel(uid);
  const isLocalized = strapi.plugin('i18n')?.service('content-types').isLocalizedContentType(model);
  return strapi.db.query(uid).findOne({
    where: {
      ...where,
      ...(isLocalized ? { locale: DEFAULT_LOCALE } : {}),
      ...(model.options?.draftAndPublish ? { publishedAt: null } : {}),
    },
  });
}

async function saveDocument(uid, existing, data, publish = true, locale = DEFAULT_LOCALE) {
  const model = strapi.getModel(uid);
  const isLocalized = strapi.plugin('i18n')?.service('content-types').isLocalizedContentType(model);
  const localizedParams = isLocalized ? { locale } : {};
  try {
    if (!existing) {
      const draft = await strapi.documents(uid).create({ ...localizedParams, data, ...(publish ? { status: 'draft' } : {}) });
      return publish ? strapi.documents(uid).publish({ documentId: draft.documentId, ...localizedParams }) : draft;
    }

    const draft = await strapi.documents(uid).update({
      documentId: existing.documentId,
      ...localizedParams,
      data,
      ...(publish ? { status: 'draft' } : {}),
    });
    return publish ? strapi.documents(uid).publish({ documentId: existing.documentId, ...localizedParams }) : draft;
  } catch (error) {
    console.error(`Seed failed for ${uid} (${locale}) document ${existing?.documentId || 'new'}:`, error?.details || error);
    throw error;
  }
}

async function upsert(uid, where, data, publish = true, locale = DEFAULT_LOCALE) {
  const model = strapi.getModel(uid);
  const isLocalized = strapi.plugin('i18n')?.service('content-types').isLocalizedContentType(model);
  const existing = await strapi.db.query(uid).findOne({
    where: {
      ...where,
      ...(isLocalized ? { locale } : {}),
      ...(publish && model.options?.draftAndPublish ? { publishedAt: null } : {}),
    },
  });
  return saveDocument(uid, existing, data, publish, locale);
}

async function upsertLocale(uid, documentId, data, publish = true, locale = ARABIC_LOCALE) {
  return saveDocument(uid, { documentId }, data, publish, locale);
}

async function ensureLocale(code, name) {
  const locales = strapi.plugin('i18n')?.service('locales');
  if (!locales) throw new Error('The Strapi i18n service is unavailable.');
  const existing = await locales.findByCode(code);
  if (existing) return existing;
  return locales.create({ code, name });
}

async function cleanupRemovedArticleBodyBlocks(site, definition) {
  const connection = strapi.db.connection;
  const siteRows = await strapi.db.query(UIDS.site).findMany({ where: { documentId: site.documentId }, select: ['id'] });
  const siteIds = siteRows.map((row) => row.id).filter(Boolean);
  if (!siteIds.length) return;

  const articleIds = await connection('articles as article')
    .join('articles_site_lnk as site_link', 'site_link.article_id', 'article.id')
    .whereIn('site_link.site_id', siteIds)
    .whereIn('article.slug', definition.articles.map((item) => item.slug))
    .pluck('article.id');
  if (!articleIds.length) return;

  await connection('articles_cmps')
    .whereIn('entity_id', articleIds)
    .whereIn('component_type', REMOVED_ARTICLE_BODY_COMPONENTS)
    .del();
}

async function cleanupOrphanRemovedArticleBodyComponents() {
  const connection = strapi.db.connection;
  const tables = [
    { table: 'components_shared_media', type: 'shared.media' },
    { table: 'components_shared_rich_texts', type: 'shared.rich-text' },
  ];

  for (const { table, type } of tables) {
    if (!(await connection.schema.hasTable(table))) continue;
    const componentIds = await connection(table).pluck('id');
    if (!componentIds.length) continue;
    const linkedIds = new Set(await connection('articles_cmps').where({ component_type: type }).whereIn('cmp_id', componentIds).pluck('cmp_id'));
    const orphanIds = componentIds.filter((id) => !linkedIds.has(id));
    if (orphanIds.length) await connection(table).whereIn('id', orphanIds).del();
  }
}

async function ensureMediaFolder(name) {
  const existing = await strapi.query('plugin::upload.folder').findOne({ where: { name } });
  if (existing) return existing;
  return strapi.plugin('upload').service('folder').create({ name, parent: null });
}

async function ensureUpload(fileName, options = {}) {
  const name = options.name || fileName.replace(/\..*$/, '');
  const existing = await strapi.query('plugin::upload.file').findOne({ where: { name } });
  if (existing) {
    return strapi.plugin('upload').service('upload').updateFileInfo(existing.id, {
      alternativeText: options.alternativeText || `Marketing CMS image: ${name}`,
      caption: options.caption || name,
      ...(options.folderId ? { folder: options.folderId } : {}),
    });
  }

  const filepath = options.filepath || path.join(__dirname, '..', 'data', 'uploads', fileName);
  const stats = fs.statSync(filepath);
  const [uploaded] = await strapi.plugin('upload').service('upload').upload({
    files: { filepath, originalFileName: fileName, size: stats.size, mimetype: mime.lookup(filepath) || 'application/octet-stream' },
    data: {
      fileInfo: {
        name,
        alternativeText: options.alternativeText || `Marketing CMS image: ${name}`,
        caption: options.caption || name,
        ...(options.folderId ? { folder: options.folderId } : {}),
      },
    },
  });
  return uploaded;
}

async function seedSiteMedia(definition) {
  const mediaDefinition = marketingMedia[definition.key];
  if (!mediaDefinition) throw new Error(`No media manifest entry exists for ${definition.key}.`);
  assertFixture(definition, mediaDefinition);

  const folder = await ensureMediaFolder(mediaDefinition.folderName);
  const files = {};
  for (const [assetKey, asset] of Object.entries(mediaDefinition.assets)) {
    const filepath = path.join(__dirname, '..', 'data', 'uploads', 'marketing', definition.key, asset.filename);
    if (!fs.existsSync(filepath)) throw new Error(`Missing ${filepath}. Run "npm run media:sync" before seeding marketing content.`);
    files[assetKey] = await ensureUpload(asset.filename, {
      filepath,
      name: `${definition.key}-${asset.filename.replace(/\..*$/, '')}`,
      alternativeText: asset.altText,
      caption: `Source asset from ${definition.siteName}: ${asset.url}`,
      folderId: folder.id,
    });
  }
  return { definition: mediaDefinition, folder, files };
}

function siteHeader(definition) {
  return {
    variant: definition.navigationVariant || 'standard',
    presentation: definition.navigationPresentation || definition.presentation || 'standard',
    brandMark: definition.navigationBrandMark || 'plain',
    accentRule: definition.navigationAccentRule || false,
    linksAlignment: definition.linksAlignment,
    links: definition.navigation,
    primaryAction: definition.primaryAction || null,
    secondaryAction: definition.secondaryAction || null,
  };
}

function siteFooter(definition) {
  return {
    presentation: definition.footer.presentation || definition.presentation || 'standard',
    brandMark: definition.footer.brandMark || 'plain',
    notePlacement: definition.footer.notePlacement || 'intro',
    description: definition.footer.description,
    columns: definition.footer.columns,
    copyright: definition.footer.copyright,
    note: definition.footer.note || null,
    legalLinks: definition.footer.legalLinks || [],
  };
}

function localizeLink(value, labels) {
  if (!value) return value;
  return { ...value, label: labels[value.label] || value.label };
}

function localizeDefinition(definition) {
  const translation = translations[definition.key];
  if (!translation) throw new Error(`Missing Arabic translation fixture for ${definition.key}.`);
  for (const collection of ['authors', 'articles', 'events']) {
    const source = translation[collection] || {};
    const missing = definition[collection]
      .map((item) => item.slug)
      .filter((slug) => !source[slug]);
    if (missing.length) {
      throw new Error(`Missing Arabic ${collection} translation for ${definition.key}: ${missing.join(', ')}.`);
    }
  }
  const labels = translation.labels || {};
  const localizeFeed = (feed) => {
    const copy = translation.feeds?.[feed.anchorId] || {};
    return {
      ...feed,
      ...copy,
      seeAllLink: localizeLink(feed.seeAllLink, labels),
    };
  };

  const localized = {
    ...definition,
    siteName: translation.siteName,
    description: translation.description,
    navigation: definition.navigation.map((item) => localizeLink(item, labels)),
    primaryAction: localizeLink(definition.primaryAction, labels),
    secondaryAction: localizeLink(definition.secondaryAction, labels),
    footer: {
      ...definition.footer,
      description: translation.description,
      note: translation.footerNote || definition.footer.note || null,
      copyright: translation.footerCopyright || definition.footer.copyright,
      columns: definition.footer.columns.map((column) => ({
        ...column,
        heading: labels[column.heading] || column.heading,
        links: column.links.map((item) => localizeLink(item, labels)),
      })),
      legalLinks: (definition.footer.legalLinks || []).map((item) => localizeLink(item, labels)),
    },
    authors: definition.authors.map((item) => ({ ...item, ...(translation.authors?.[item.slug] || {}) })),
    articles: definition.articles.map((item) => ({
      ...item,
      ...(translation.articles?.[item.slug] || {}),
      category: item.category ? translation.categories?.[item.category] || item.category : item.category,
    })),
    events: definition.events.map((item) => ({ ...item, ...(translation.events?.[item.slug] || {}) })),
    hero: {
      ...definition.hero,
      ...Object.fromEntries(Object.entries(translation.hero || {}).filter(([key]) => key !== 'slides')),
      primaryCta: translation.hero?.primaryCta
        ? { ...definition.hero.primaryCta, label: translation.hero.primaryCta }
        : localizeLink(definition.hero.primaryCta, labels),
      secondaryCta: translation.hero?.secondaryCta
        ? { ...definition.hero.secondaryCta, label: translation.hero.secondaryCta }
        : localizeLink(definition.hero.secondaryCta, labels),
      slides: definition.hero.slides.map((slide) => {
        const key = slide.articleSlug || slide.mediaKey;
        const copy = translation.hero?.slides?.[key] || {};
        return {
          ...slide,
          ...copy,
          cta: copy.cta ? { ...slide.cta, label: copy.cta } : localizeLink(slide.cta, labels),
        };
      }),
    },
    feeds: definition.feeds.map(localizeFeed),
    imageBanner: {
      ...definition.imageBanner,
      ...(translation.imageBanner || {}),
      link: localizeLink(definition.imageBanner.link, labels),
    },
    eventFeed: {
      ...definition.eventFeed,
      ...(translation.eventFeed || {}),
      seeAllLink: localizeLink(definition.eventFeed.seeAllLink, labels),
    },
    peopleFeed: {
      ...definition.peopleFeed,
      ...(translation.peopleFeed || {}),
      seeAllLink: localizeLink(definition.peopleFeed.seeAllLink, labels),
    },
    faq: {
      ...definition.faq,
      ...(translation.faq || {}),
    },
    newsletter: {
      ...definition.newsletter,
      ...(translation.newsletter || {}),
    },
  };

  if (localized.newsletter.quote) localized.newsletter.quote = { ...definition.newsletter.quote, ...localized.newsletter.quote };
  if (localized.faq.items) localized.faq.items = localized.faq.items.map((item, index) => ({ ...definition.faq.items[index], ...item }));
  return localized;
}

function buildPageSections(definition, records, media) {
  const articleBySlug = records.articleBySlug;
  const authorBySlug = records.authorBySlug;
  const eventBySlug = records.eventBySlug;
  const articleRelations = (slugs) => connectMany(slugs.map((slug) => articleBySlug[slug]));
  const slideCta = (slide) => {
    const href = slide.cta?.href;
    if (!href?.includes(':slug')) return slide.cta || null;
    const article = slide.articleSlug ? articleBySlug[slide.articleSlug] : null;
    if (!article?.slug) return null;
    return { ...slide.cta, href: href.replaceAll(':slug', article.slug) };
  };
  const presentationFor = (section) => section.presentation || definition.presentation || 'standard';
  const isAccented = (section) => presentationFor(section) === 'accented';
  const isTechnical = (section) => presentationFor(section) === 'technical';

  const sections = [
    {
      __component: 'blocks.hero',
      anchorId: 'top',
      presentation: presentationFor(definition.hero),
      headingTreatment: definition.hero.headingTreatment || (isAccented(definition.hero) ? 'accented' : 'standard'),
      headingAccentWord: definition.hero.headingAccentWord || null,
      imageTreatment: definition.hero.imageTreatment || (isTechnical(definition.hero) || isAccented(definition.hero) ? 'outlined' : 'standard'),
      controlsTreatment: definition.hero.controlsTreatment || (isAccented(definition.hero) ? 'framed' : 'standard'),
      variant: definition.hero.variant,
      eyebrow: definition.hero.eyebrow || null,
      heading: definition.hero.heading || null,
      description: definition.hero.description || null,
      slides: definition.hero.slides.map((slide) => ({
        tag: slide.tag,
        title: slide.title,
        description: slide.description,
        image: media.files[slide.mediaKey],
        article: slide.articleSlug ? connect(articleBySlug[slide.articleSlug]) : null,
        cta: slideCta(slide),
        metric: slide.metric || null,
        metricLabel: slide.metricLabel || null,
      })),
      primaryCta: definition.hero.primaryCta || null,
      secondaryCta: definition.hero.secondaryCta || null,
    },
  ];

  for (const feed of definition.feeds) {
    sections.push({
      __component: 'blocks.article-feed',
      anchorId: feed.anchorId,
      presentation: presentationFor(feed),
      cardTreatment: feed.cardTreatment || presentationFor(feed),
      metadataTreatment: feed.metadataTreatment || 'standard',
      featuredTreatment: feed.featuredTreatment || (feed.layout === 'featured-stack' ? 'stacked' : 'standard'),
      eyebrow: feed.eyebrow || null,
      heading: feed.heading,
      description: feed.description || null,
      source: 'manual',
      layout: feed.layout,
      articles: articleRelations(feed.articles),
      featuredArticle: feed.featuredArticle ? connect(articleBySlug[feed.featuredArticle]) : null,
      limit: feed.limit,
      showAuthor: feed.showAuthor,
      showFeaturedAuthor: feed.showFeaturedAuthor || false,
      showCategory: feed.showCategory,
      showReadTime: feed.showReadTime,
      showFeaturedReadTime: feed.showFeaturedReadTime || false,
      showSignalScore: feed.showSignalScore || false,
      showCover: feed.showCover,
      showDescription: feed.showDescription || false,
      seeAllLink: feed.seeAllLink || null,
    });
  }

  sections.push({
    __component: 'blocks.image-banner',
    anchorId: 'banner',
    presentation: presentationFor(definition.imageBanner),
    patternTreatment: definition.imageBanner.patternTreatment || (isAccented(definition.imageBanner) ? 'grid' : 'none'),
    badgeTreatment: definition.imageBanner.badgeTreatment || (isAccented(definition.imageBanner) ? 'inline-floating' : 'inline'),
    eyebrow: definition.imageBanner.eyebrow || null,
    heading: definition.imageBanner.heading,
    description: definition.imageBanner.description || null,
    badgeLabel: definition.imageBanner.badgeLabel || null,
    variant: definition.imageBanner.variant,
    width: definition.imageBanner.width || 'full-width',
    image: media.files[definition.imageBanner.mediaKey],
    overlay: definition.imageBanner.overlay,
    link: definition.imageBanner.link || null,
  });

  sections.push({
    __component: 'blocks.event-feed',
    anchorId: 'events',
    presentation: presentationFor(definition.eventFeed),
    rowTreatment: definition.eventFeed.rowTreatment || (isAccented(definition.eventFeed) ? 'accented' : 'standard'),
    eyebrow: definition.eventFeed.eyebrow || null,
    heading: definition.eventFeed.heading,
    description: definition.eventFeed.description || null,
    layout: definition.eventFeed.layout,
    events: connectMany(definition.eventFeed.events.map((slug) => eventBySlug[slug])),
    limit: definition.eventFeed.limit,
    seeAllLink: definition.eventFeed.seeAllLink || null,
  });

  sections.push({
    __component: 'blocks.people-feed',
    anchorId: 'people',
    presentation: presentationFor(definition.peopleFeed),
    cardTreatment: definition.peopleFeed.cardTreatment || presentationFor(definition.peopleFeed),
    metricTreatment: definition.peopleFeed.metricTreatment || (isAccented(definition.peopleFeed) ? 'accented' : 'standard'),
    eyebrow: definition.peopleFeed.eyebrow || null,
    heading: definition.peopleFeed.heading,
    description: definition.peopleFeed.description || null,
    layout: definition.peopleFeed.layout,
    people: connectMany(definition.peopleFeed.people.map((slug) => authorBySlug[slug])),
    limit: definition.peopleFeed.limit,
    showCoverage: definition.peopleFeed.showCoverage,
    seeAllLink: definition.peopleFeed.seeAllLink || null,
  });

  sections.push({
    __component: 'blocks.faq-section',
    anchorId: 'faq',
    presentation: presentationFor(definition.faq),
    questionTreatment: definition.faq.questionTreatment || (isAccented(definition.faq) ? 'accented' : 'standard'),
    indicatorTreatment: definition.faq.indicatorTreatment || (isAccented(definition.faq) ? 'filled' : 'plain'),
    eyebrow: definition.faq.eyebrow || null,
    heading: definition.faq.heading,
    description: definition.faq.description || null,
    items: definition.faq.items,
  });

  sections.push({
    __component: 'blocks.newsletter-cta',
    anchorId: 'subscribe',
    presentation: presentationFor(definition.newsletter),
    formTreatment: definition.newsletter.formTreatment || presentationFor(definition.newsletter),
    quoteTreatment: definition.newsletter.quoteTreatment || (definition.newsletter.quote ? 'editorial' : 'standard'),
    layout: definition.newsletter.layout,
    eyebrow: definition.newsletter.eyebrow || null,
    heading: definition.newsletter.heading,
    description: definition.newsletter.description || null,
    emailPlaceholder: definition.newsletter.emailPlaceholder || 'your@email.com',
    buttonLabel: definition.newsletter.buttonLabel || 'Subscribe',
    privacyText: definition.newsletter.privacyText || null,
    successMessage: definition.newsletter.successMessage || null,
    quote: definition.newsletter.quote || null,
  });

  const sectionByKey = new Map();
  sections.forEach((section) => {
    const key = section.__component === 'blocks.hero'
      ? 'hero'
      : section.__component === 'blocks.article-feed'
        ? `feed:${section.anchorId}`
        : section.__component === 'blocks.image-banner'
          ? 'image-banner'
          : section.__component === 'blocks.event-feed'
            ? 'event-feed'
            : section.__component === 'blocks.people-feed'
              ? 'people-feed'
              : section.__component === 'blocks.faq-section'
                ? 'faq'
                : 'newsletter';
    sectionByKey.set(key, section);
  });

  const defaultOrder = ['hero', ...definition.feeds.map((feed) => `feed:${feed.anchorId}`), 'image-banner', 'event-feed', 'people-feed', 'faq', 'newsletter'];
  const sectionOrder = definition.sectionOrder || defaultOrder;
  const unknownKeys = sectionOrder.filter((key) => !sectionByKey.has(key));
  const missingKeys = [...sectionByKey.keys()].filter((key) => !sectionOrder.includes(key));
  if (unknownKeys.length || missingKeys.length || new Set(sectionOrder).size !== sectionOrder.length) {
    throw new Error(`Invalid section order for ${definition.key}. Unknown: ${unknownKeys.join(', ') || 'none'}; missing: ${missingKeys.join(', ') || 'none'}.`);
  }

  return sectionOrder.map((key) => ({
    ...sectionByKey.get(key),
    // Keep fixture-created sections stable across reruns and locales. The
    // dashboard uses the same identity for lock and region-version keys.
    sectionId: `seed_${slugify(definition.key)}_${slugify(key)}`.slice(0, 96),
  }));
}

async function findHomepage(site, locale = DEFAULT_LOCALE) {
  const pages = await strapi.db.query(UIDS.page).findMany({ where: { path: '/', locale, publishedAt: null }, populate: ['site'] });
  return pages.find((page) => page.site && (page.site.documentId === relation(site) || page.site.id === site.id));
}

async function removeCategoryDocument(documentId) {
  await strapi.documents(UIDS.category).delete({ documentId, locale: '*' });
}

async function cleanupDuplicateCategories(site, definition) {
  const categoryNames = [...new Set(definition.articles.map((item) => item.category).filter(Boolean))];
  if (!categoryNames.length) return;

  for (const categoryName of categoryNames) {
    const slug = `${definition.key}-${slugify(categoryName)}`;
    const entries = await strapi.db.query(UIDS.category).findMany({ where: { slug }, populate: { site: true } });
    const matching = entries
      .filter((entry) => entry.site?.documentId === site.documentId)
      .sort((a, b) => a.id - b.id);
    const documentIds = [...new Set(matching.map((entry) => entry.documentId).filter(Boolean))];
    for (const duplicateDocumentId of documentIds.slice(1)) await removeCategoryDocument(duplicateDocumentId);
  }
}

async function createOrUpdateSiteContent(organization, definition) {
  const media = await seedSiteMedia(definition);
  const site = await upsert(UIDS.site, { slug: definition.siteSlug }, {
    name: definition.siteName,
    slug: definition.siteSlug,
    siteDescription: definition.description,
    organization: connect(organization),
    brandTheme: definition.brandTheme,
    navigation: siteHeader(definition),
    footer: siteFooter(definition),
    defaultSeo: { metaTitle: definition.siteName, metaDescription: definition.description, shareImage: media.files[definition.imageBanner.mediaKey] },
  });
  const siteRow = await strapi.db.query(UIDS.site).findOne({ where: { documentId: site.documentId, locale: DEFAULT_LOCALE, publishedAt: null } });
  const scopedWhere = (field, value) => (siteRow?.id ? { [field]: value, site: siteRow.id } : { [field]: value });
  await cleanupDuplicateCategories(site, definition);

  const categoryRecords = {};
  const categoryNames = [...new Set(definition.articles.map((item) => item.category).filter(Boolean))];
  for (const categoryName of categoryNames) {
    const slug = `${definition.key}-${slugify(categoryName)}`;
    categoryRecords[categoryName] = await upsert(UIDS.category, scopedWhere('slug', slug), { name: categoryName, slug, description: null, site: connect(site) });
  }

  const authorBySlug = {};
  for (const item of definition.authors) {
    const record = await upsert(UIDS.author, scopedWhere('name', item.name), {
      name: item.name,
      avatar: item.mediaKey ? media.files[item.mediaKey] : null,
      email: null,
      role: item.role,
      bio: item.bio,
      focus: item.focus || null,
      coverage: item.coverage ?? null,
      isFeatured: item.isFeatured,
      site: connect(site),
    });
    authorBySlug[item.slug] = record;
  }

  const articleBySlug = {};
  for (const item of definition.articles) {
    const record = await upsert(UIDS.article, scopedWhere('slug', item.slug), {
      title: item.title,
      description: item.description,
      body: item.body || null,
      displayDate: item.displayDate || null,
      slug: item.slug,
      cover: item.mediaKey ? media.files[item.mediaKey] : null,
      author: item.authorSlug ? connect(authorBySlug[item.authorSlug]) : null,
      category: item.category ? connect(categoryRecords[item.category]) : null,
      contentType: item.contentType,
      readTime: item.readTime ?? null,
      featured: item.featured,
      signalScore: item.signalScore ?? null,
      site: connect(site),
      blocks: item.blocks || [],
    });
    articleBySlug[item.slug] = record;
  }

  const eventBySlug = {};
  for (const item of definition.events) {
    const record = await upsert(UIDS.event, scopedWhere('slug', item.slug), {
      title: item.title,
      slug: item.slug,
      description: item.description || null,
      eventType: item.eventType,
      startAt: item.startAt,
      endAt: item.endAt || null,
      timeLabel: item.timeLabel || null,
      location: item.location,
      registrationUrl: item.registrationUrl || null,
      registrationStatus: item.registrationStatus || 'open',
      seatsRemaining: item.seatsRemaining ?? null,
      site: connect(site),
    });
    eventBySlug[item.slug] = record;
  }

  const pageData = {
    title: `${definition.siteName} Homepage`,
    path: '/',
    pageType: 'home',
    site: connect(site),
    seo: { metaTitle: definition.siteName, metaDescription: definition.description, shareImage: media.files[definition.imageBanner.mediaKey] },
    sections: buildPageSections(definition, { articleBySlug, authorBySlug, eventBySlug }, media),
  };
  const existingHomepage = await findHomepage(site);
  await saveDocument(UIDS.page, existingHomepage, pageData, true);

  await reconcileSiteRecords(siteRow || site, definition, { categoryRecords });
  await cleanupRemovedArticleBodyBlocks(site, definition);
  return {
    site,
    siteRow,
    media,
    categoryRecords,
    authorBySlug,
    articleBySlug,
    eventBySlug,
    homepage: await findHomepage(site, DEFAULT_LOCALE),
  };
}

async function createOrUpdateArabicSiteContent(englishRecords, definition, organization) {
  const arabic = localizeDefinition(definition);
  const englishSite = englishRecords.site;
  const arabicSite = await upsertLocale(UIDS.site, englishSite.documentId, {
    name: arabic.siteName,
    slug: definition.siteSlug,
    siteDescription: arabic.description,
    organization: connect(organization),
    brandTheme: definition.brandTheme,
    navigation: siteHeader(arabic),
    footer: siteFooter(arabic),
    defaultSeo: {
      metaTitle: arabic.siteName,
      metaDescription: arabic.description,
      shareImage: englishRecords.media.files[definition.imageBanner.mediaKey],
    },
  });

  const arabicCategoryRecords = {};
  for (const [categoryName, englishCategory] of Object.entries(englishRecords.categoryRecords)) {
    const translatedCategoryName = translations[definition.key].categories?.[categoryName] || categoryName;
    arabicCategoryRecords[categoryName] = await upsertLocale(UIDS.category, englishCategory.documentId, {
      name: translatedCategoryName,
      slug: `${definition.key}-${slugify(categoryName)}`,
      description: null,
      site: connect(arabicSite),
    });
  }

  const arabicAuthorBySlug = {};
  for (const item of definition.authors) {
    const translated = arabic.authors.find((author) => author.slug === item.slug);
    const englishAuthor = englishRecords.authorBySlug[item.slug];
    arabicAuthorBySlug[item.slug] = await upsertLocale(UIDS.author, englishAuthor.documentId, {
      name: translated.name,
      avatar: item.mediaKey ? englishRecords.media.files[item.mediaKey] : null,
      email: null,
      role: translated.role,
      bio: translated.bio,
      focus: translated.focus || null,
      coverage: item.coverage ?? null,
      isFeatured: item.isFeatured,
      site: connect(arabicSite),
    });
  }

  const arabicArticleBySlug = {};
  for (const item of definition.articles) {
    const translated = arabic.articles.find((article) => article.slug === item.slug);
    const englishArticle = englishRecords.articleBySlug[item.slug];
    arabicArticleBySlug[item.slug] = await upsertLocale(UIDS.article, englishArticle.documentId, {
      title: translated.title,
      description: translated.description,
      body: translated.body || null,
      displayDate: item.displayDate || null,
      slug: item.slug,
      cover: item.mediaKey ? englishRecords.media.files[item.mediaKey] : null,
      author: item.authorSlug ? connect(arabicAuthorBySlug[item.authorSlug]) : null,
      category: item.category ? connect(arabicCategoryRecords[item.category]) : null,
      contentType: item.contentType,
      readTime: item.readTime ?? null,
      featured: item.featured,
      signalScore: item.signalScore ?? null,
      site: connect(arabicSite),
      blocks: translated.blocks || [],
    });
  }

  const arabicEventBySlug = {};
  for (const item of definition.events) {
    const translated = arabic.events.find((event) => event.slug === item.slug);
    const englishEvent = englishRecords.eventBySlug[item.slug];
    arabicEventBySlug[item.slug] = await upsertLocale(UIDS.event, englishEvent.documentId, {
      title: translated.title,
      slug: item.slug,
      description: translated.description || null,
      eventType: translated.eventType,
      startAt: item.startAt,
      endAt: item.endAt || null,
      timeLabel: translated.timeLabel || null,
      location: translated.location,
      registrationUrl: item.registrationUrl || null,
      registrationStatus: item.registrationStatus || 'open',
      seatsRemaining: item.seatsRemaining ?? null,
      site: connect(arabicSite),
    });
  }

  const pageData = {
    title: `${arabic.siteName} الصفحة الرئيسية`,
    path: '/',
    pageType: 'home',
    site: connect(arabicSite),
    seo: {
      metaTitle: arabic.siteName,
      metaDescription: arabic.description,
      shareImage: englishRecords.media.files[definition.imageBanner.mediaKey],
    },
    sections: buildPageSections(arabic, {
      articleBySlug: arabicArticleBySlug,
      authorBySlug: arabicAuthorBySlug,
      eventBySlug: arabicEventBySlug,
    }, englishRecords.media),
  };
  const englishHomepage = englishRecords.homepage || await findHomepage(englishSite);
  await upsertLocale(UIDS.page, englishHomepage.documentId, pageData);
}

async function reconcileSiteRecords(site, definition, records) {
  const rules = [
    { uid: UIDS.article, keep: new Set(definition.articles.map((item) => item.slug)), field: 'slug', key: (item) => item.slug },
    { uid: UIDS.author, keep: new Set(definition.authors.map((item) => item.name)), field: 'name', key: (item) => item.name },
    { uid: UIDS.category, keep: new Set(Object.keys(records.categoryRecords).map((name) => `${definition.key}-${slugify(name)}`)), field: 'slug', key: (item) => item.slug },
    { uid: UIDS.event, keep: new Set(definition.events.map((item) => item.slug)), field: 'slug', key: (item) => item.slug },
  ];

  for (const rule of rules) {
    const existing = await strapi.db.query(rule.uid).findMany({ where: { site: site.id }, select: ['documentId', rule.field] });
    const staleDocumentIds = new Set(existing.filter((item) => !rule.keep.has(rule.key(item))).map((item) => item.documentId).filter(Boolean));
    for (const documentId of staleDocumentIds) {
      await strapi.documents(rule.uid).delete({ documentId });
    }
  }
}

async function run() {
  await restrictPublicPermissions(strapi, PUBLIC_DELIVERY_MODELS);
  await ensureLocale(ARABIC_LOCALE, 'Arabic (ar)');
  const organization = await upsert(UIDS.organization, { slug: 'marketing-concepts' }, {
    name: 'Marketing Concepts',
    slug: 'marketing-concepts',
    description: 'Marketing organization for the Atelier, Meridian, and Signal sites.',
  }, false);

  for (const definition of themes) {
    const englishRecords = await createOrUpdateSiteContent(organization, definition);
    await createOrUpdateArabicSiteContent(englishRecords, definition, organization);
  }
  await cleanupOrphanRemovedArticleBodyComponents();
}

async function main() {
  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();
  app.log.level = 'error';
  try {
    await run();
    console.log('Marketing CMS seed completed successfully.');
    process.exit(0);
  } catch (error) {
    console.error(error);
    if (error?.details) console.error('Seed validation details:', JSON.stringify(error.details, null, 2));
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
