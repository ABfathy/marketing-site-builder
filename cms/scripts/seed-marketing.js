'use strict';

const fs = require('fs-extra');
const path = require('path');
const mime = require('mime-types');
const { createStrapi, compileStrapi } = require('@strapi/strapi');
const { themes } = require('../data/marketing-content');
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

const REMOVED_ARTICLE_BODY_COMPONENTS = ['shared.media', 'shared.rich-text'];
const NAVIGATION_ALIGNMENTS = new Set(['left', 'center', 'right']);
const ENUMS = {
  sectionDesignTreatment: new Set(['generic', 'atelier', 'meridian', 'signal']),
  navigationVariant: new Set(['standard', 'pill']),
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

  assertEnum(definition.sectionDesignTreatment || 'generic', ENUMS.sectionDesignTreatment, 'section design treatment');
  assertEnum(definition.navigationVariant || 'standard', ENUMS.navigationVariant, 'navigation variant');
  assertEnum(definition.hero.variant, ENUMS.heroVariant, 'hero variant');
  definition.feeds.forEach((feed) => assertEnum(feed.layout, ENUMS.articleLayout, `feed ${feed.anchorId} layout`));
  assertEnum(definition.imageBanner.variant, ENUMS.imageBannerVariant, 'image banner variant');
  assertEnum(definition.imageBanner.width || 'full-width', ENUMS.imageBannerWidth, 'image banner width');
  assertEnum(definition.imageBanner.overlay, ENUMS.imageBannerOverlay, 'image banner overlay');
  assertEnum(definition.eventFeed.layout, ENUMS.eventLayout, 'event layout');
  assertEnum(definition.peopleFeed.layout, ENUMS.peopleLayout, 'people layout');
  assertEnum(definition.newsletter.layout, ENUMS.newsletterLayout, 'newsletter layout');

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
  return strapi.db.query(uid).findOne({ where });
}

async function saveDocument(uid, existing, data, publish = true) {
  if (!existing) {
    const draft = await strapi.documents(uid).create({ data, ...(publish ? { status: 'draft' } : {}) });
    return publish ? strapi.documents(uid).publish({ documentId: draft.documentId }) : draft;
  }

  const draft = await strapi.documents(uid).update({
    documentId: existing.documentId,
    data,
    ...(publish ? { status: 'draft' } : {}),
  });
  return publish ? strapi.documents(uid).publish({ documentId: existing.documentId }) : draft;
}

async function upsert(uid, where, data, publish = true) {
  return saveDocument(uid, await findOne(uid, where), data, publish);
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
    linksAlignment: definition.linksAlignment,
    links: definition.navigation,
    primaryAction: definition.primaryAction || null,
    secondaryAction: definition.secondaryAction || null,
  };
}

function siteFooter(definition) {
  return {
    description: definition.footer.description,
    columns: definition.footer.columns,
    copyright: definition.footer.copyright,
    note: definition.footer.note || null,
    legalLinks: definition.footer.legalLinks || [],
  };
}

function buildPageSections(definition, records, media) {
  const articleBySlug = records.articleBySlug;
  const authorBySlug = records.authorBySlug;
  const eventBySlug = records.eventBySlug;
  const articleRelations = (slugs) => connectMany(slugs.map((slug) => articleBySlug[slug]));
  const treatmentFor = (section) => section.designTreatment || definition.sectionDesignTreatment || 'generic';

  const sections = [
    {
      __component: 'blocks.hero',
      anchorId: 'top',
      designTreatment: treatmentFor(definition.hero),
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
        cta: slide.cta || null,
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
      designTreatment: treatmentFor(feed),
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
    designTreatment: treatmentFor(definition.imageBanner),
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
    designTreatment: treatmentFor(definition.eventFeed),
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
    designTreatment: treatmentFor(definition.peopleFeed),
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
    designTreatment: treatmentFor(definition.faq),
    eyebrow: definition.faq.eyebrow || null,
    heading: definition.faq.heading,
    description: definition.faq.description || null,
    items: definition.faq.items,
  });

  sections.push({
    __component: 'blocks.newsletter-cta',
    anchorId: 'subscribe',
    designTreatment: treatmentFor(definition.newsletter),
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

  return sectionOrder.map((key) => sectionByKey.get(key));
}

async function findHomepage(site) {
  const pages = await strapi.db.query(UIDS.page).findMany({ where: { path: '/' }, populate: ['site'] });
  return pages.find((page) => page.site && (page.site.documentId === relation(site) || page.site.id === site.id));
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
  const siteRow = await strapi.db.query(UIDS.site).findOne({ where: { documentId: site.documentId } });
  const scopedWhere = (field, value) => (siteRow?.id ? { [field]: value, site: siteRow.id } : { [field]: value });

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
  return site;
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
  const organization = await upsert(UIDS.organization, { slug: 'marketing-concepts' }, {
    name: 'Marketing Concepts',
    slug: 'marketing-concepts',
    description: 'Demo organization for the Atelier, Meridian, and Signal CMS concepts.',
  }, false);

  for (const definition of themes) await createOrUpdateSiteContent(organization, definition);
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
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
