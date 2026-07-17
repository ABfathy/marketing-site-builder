'use strict';

const fs = require('fs-extra');
const path = require('path');
const mime = require('mime-types');
const { createStrapi, compileStrapi } = require('@strapi/strapi');
const marketingMedia = require('../data/marketing-media.json');

const UIDS = {
  organization: 'api::organization.organization',
  site: 'api::site.site',
  page: 'api::page.page',
  article: 'api::article.article',
  author: 'api::author.author',
  category: 'api::category.category',
  event: 'api::event.event',
};

const themeDefinitions = [
  {
    key: 'atelier',
    siteName: 'Atelier Demo',
    siteSlug: 'atelier-demo',
    description: 'A warm editorial concept for design, culture, and considered living.',
    brandTheme: {
      preset: 'atelier',
      backgroundColor: '#F5F1EB',
      surfaceColor: '#FFFFFF',
      surfaceAltColor: '#EDE8E0',
      textColor: '#18140E',
      mutedTextColor: '#9B9189',
      borderColor: '#DDD7CE',
      primaryColor: '#B85C38',
      accentColor: '#B85C38',
      secondaryColor: '#EDE8E0',
      headingFont: 'playfair-display',
      bodyFont: 'dm-sans',
      labelFont: 'dm-sans',
      radiusStyle: 'soft',
    },
    navigationVariant: 'standard',
    navigation: [
      { label: 'Features', href: '#features' },
      { label: 'Culture', href: '#culture' },
      { label: 'Events', href: '#events' },
      { label: 'Shop', href: '#shop' },
    ],
    primaryAction: { label: 'Subscribe', href: '#subscribe', variant: 'primary' },
    bannerVariant: 'editorial',
    ctaLayout: 'split',
    ctaQuote: {
      body: 'Good design is honest. It does not make a product more innovative, powerful, or valuable than it really is.',
      attribution: 'Dieter Rams',
    },
    articles: [
      ['architecture-for-the-living-city', 'Architecture for the Living City', 'How a new generation of urban designers is reshaping shared space.', 'feature', 'Design', 12],
      ['considered-objects', 'The Case for Considered Objects', 'Why the objects we surround ourselves with matter more than we think.', 'story', 'Design', 8],
      ['fermentation-as-philosophy', 'Fermentation as Philosophy', 'A new class of chefs is treating time and microbes as primary ingredients.', 'feature', 'Food', 7],
      ['slow-manufacturing', 'On the Ethics of Slow Manufacturing', 'The makers changing how thoughtful products are made.', 'analysis', 'Industry', 9],
    ],
    authors: [
      ['elena-marchetti', 'Elena Marchetti', 'Design Editor', 'Covers material culture and the future of making from Milan.', 'Design', 82],
      ['tomas-rivera', 'Tomás Rivera', 'Food & Culture', 'Writes about fermentation, ritual, and regional cuisine from Mexico City.', 'Food', 68],
      ['nadia-okonkwo', 'Nadia Okonkwo', 'Profile Writer', 'Specialises in long-form portraits of makers and independent thinkers.', 'Profiles', 74],
    ],
    events: [
      ['open-studio-new-works', 'Open Studio: New Works in Textile', 'Exhibition', 'Fitzroy Studio, Melbourne', '2026-07-19T11:00:00.000Z', '11:00 – 18:00'],
      ['independent-publishing', 'Lecture: The Future of Independent Publishing', 'Talk', 'Whitechapel Gallery, London', '2026-07-24T19:00:00.000Z', '19:00 – 21:00'],
    ],
    faq: [
      ['What is the editorial focus of this publication?', 'We cover the intersection of design, culture, craft, and considered living.'],
      ['How can I contribute or pitch a story?', 'Send a brief synopsis aligned with our editorial mission to the editorial desk.'],
      ['Do you host events or exhibitions?', 'We organize studio tours, lectures, and maker markets throughout the year.'],
    ],
  },
  {
    key: 'meridian',
    siteName: 'Meridian Demo',
    siteSlug: 'meridian-demo',
    description: 'A dark intelligence concept for forward-looking global analysis.',
    brandTheme: {
      preset: 'meridian',
      backgroundColor: '#0C0F18',
      surfaceColor: '#121520',
      surfaceAltColor: '#181C2A',
      textColor: '#E6E9F4',
      mutedTextColor: '#8A90A8',
      borderColor: '#1C2036',
      primaryColor: '#F0A500',
      accentColor: '#4F7CFF',
      secondaryColor: '#1E2234',
      headingFont: 'outfit',
      bodyFont: 'inter',
      labelFont: 'inter',
      radiusStyle: 'sharp',
    },
    navigationVariant: 'standard',
    navigation: [
      { label: 'Intelligence', href: '#intelligence' },
      { label: 'Markets', href: '#markets' },
      { label: 'Climate', href: '#climate' },
      { label: 'Events', href: '#events' },
    ],
    secondaryAction: { label: 'Sign in', href: '#signin', variant: 'default' },
    primaryAction: { label: 'Subscribe', href: '#subscribe', variant: 'primary' },
    bannerVariant: 'report',
    ctaLayout: 'centered',
    articles: [
      ['decentralised-infrastructure', 'The Coming Decade of Decentralised Infrastructure', 'How distributed systems are reshaping global supply chains.', 'analysis', 'Intelligence', 14],
      ['sovereign-wealth-funds', 'Sovereign Wealth Funds Pivot to Hard Assets', 'The world’s largest state funds are accumulating land, infrastructure, and commodities.', 'report', 'Markets', 10],
      ['deep-sea-minerals', 'The New Scramble for Deep-Sea Minerals', 'Critical mineral deposits are triggering a race between states and private consortia.', 'analysis', 'Geopolitics', 12],
      ['semiconductor-map', 'The Semiconductor Map After Decoupling', 'A new industrial geography is taking shape.', 'deep-dive', 'Technology', 16],
    ],
    authors: [
      ['marcus-osei', 'Marcus Osei', 'Finance & Capital Markets', 'Covers sovereign wealth, commodity markets, and institutional capital flows.', 'Markets', 82],
      ['yuki-tanaka', 'Yuki Tanaka', 'Geopolitics Correspondent', 'Reports on Indo-Pacific strategy, trade corridors, and East Asian security.', 'Geopolitics', 71],
      ['priya-chandran', 'Priya Chandran', 'Technology & Strategy', 'Covers dual-use technology, AI governance, and cyber geopolitics.', 'Technology', 77],
    ],
    events: [
      ['meridian-summit', 'Meridian Summit: Energy Transition', 'Summit', 'Oslo, Norway', '2026-07-21T09:00:00.000Z', '09:00'],
      ['indo-pacific-briefing', 'Briefing: Indo-Pacific Trade Routes', 'Briefing', 'Singapore', '2026-07-28T14:00:00.000Z', '14:00'],
    ],
    faq: [
      ['Who is Meridian written for?', 'Meridian is for investors, policy practitioners, strategists, and senior executives.'],
      ['How often is content published?', 'We publish several pieces each week and a flagship weekly briefing.'],
      ['Do you offer trial access?', 'New subscribers can begin with a free trial of the individual tier.'],
    ],
  },
  {
    key: 'signal',
    siteName: 'Signal Demo',
    siteSlug: 'signal-demo',
    description: 'An optimistic intelligence concept for practical ideas and a more livable future.',
    brandTheme: {
      preset: 'signal',
      backgroundColor: '#F3F7F2',
      surfaceColor: '#FFFFFF',
      surfaceAltColor: '#E5EEE8',
      textColor: '#112A34',
      mutedTextColor: '#648078',
      borderColor: '#C9D9D2',
      primaryColor: '#2456F5',
      accentColor: '#FF725C',
      secondaryColor: '#D8F36A',
      headingFont: 'syne',
      bodyFont: 'manrope',
      labelFont: 'dm-mono',
      radiusStyle: 'pill',
    },
    navigationVariant: 'pill',
    navigation: [
      { label: 'Stories', href: '#stories' },
      { label: 'Signals', href: '#signals' },
      { label: 'Field notes', href: '#field-notes' },
      { label: 'People', href: '#people' },
    ],
    primaryAction: { label: 'Get the brief', href: '#subscribe', variant: 'primary' },
    bannerVariant: 'field-guide',
    ctaLayout: 'full-width',
    heroMetrics: [
      { value: '7 cities', label: 'in the study' },
      { value: '42%', label: 'less peak demand' },
      { value: '18 makers', label: 'in the network' },
    ],
    articles: [
      ['cities-learning-to-breathe', 'The Cities Learning to Breathe Again', 'A field guide to the small ideas making urban life more generous.', 'feature', 'Cities', 12, 86],
      ['soft-infrastructure', 'The Soft Infrastructure of a Good Neighborhood', 'Libraries, benches, shade, and the details that make a place feel like yours.', 'story', 'Design', 8, 82],
      ['growers-bringing-flavor', 'The Growers Bringing Flavor Back to the Edge', 'Small farms are finding a new role inside the city.', 'field-note', 'Food', 6, 71],
      ['new-commons', 'The New Commons', 'A guide to the spaces people are rebuilding between private and public life.', 'deep-dive', 'Research', 16, 94],
      ['repair-cafes', 'Why Repair Cafés Are Becoming Civic Rooms', 'A field note on repair, access, and belonging.', 'brief', 'Culture', 5, 64],
    ],
    authors: [
      ['mina-park', 'Mina Park', 'Place & Belonging', 'Maps the social details that make public life feel possible.', 'Cities', 82],
      ['jon-bell', 'Jon Bell', 'Food Systems', 'Follows the people changing how ingredients move through a city.', 'Food', 68],
      ['aya-mensah', 'Aya Mensah', 'Open Technology', 'Reports on public tools and the people behind them.', 'Technology', 74],
      ['luca-costa', 'Luca Costa', 'Climate & Craft', 'Writes about repair, materials, and resilient ways of making.', 'Climate', 59],
    ],
    events: [
      ['signal-salon', 'Signal Salon: Designing for Belonging', 'Conversation', 'The Tram Depot, Lisbon', '2026-07-19T18:30:00.000Z', '18:30', 12],
      ['open-table', 'Open Table: Food Beyond the Grocery Store', 'Gathering', 'Online + 4 cities', '2026-07-24T19:00:00.000Z', '19:00'],
      ['living-street', 'Walkshop: Reading the Living Street', 'Walkshop', 'Cairo, Egypt', '2026-08-02T08:00:00.000Z', '08:00', 8],
    ],
    faq: [
      ['What does Signal cover?', 'Signal looks at the ideas, tools, and people changing everyday life from the ground up.'],
      ['How is the weekly signal scored?', 'Stories are scored for reader momentum, evidence depth, and practical relevance.'],
      ['Can I use Signal in my organisation?', 'Teams can share a workspace, save field guides, and use the briefing archive.'],
      ['Do you accept story pitches?', 'Send a short note with the idea, why it matters now, and where you would report it from.'],
    ],
  },
];

function relation(document) {
  return document.documentId || document.id;
}

function connect(document) {
  return { connect: [relation(document)] };
}

function connectMany(documents) {
  return { connect: documents.map(relation) };
}

async function findOne(uid, where) {
  return strapi.db.query(uid).findOne({ where });
}

async function findHomepage(site) {
  const pages = await strapi.db.query(UIDS.page).findMany({
    where: { path: '/' },
    populate: ['site'],
  });

  return pages.find(
    (page) =>
      page.site &&
      (page.site.documentId === relation(site) || page.site.id === site.id)
  );
}

async function upsert(uid, where, data, publish = true) {
  const existing = await findOne(uid, where);
  return saveDocument(uid, existing, data, publish);
}

async function saveDocument(uid, existing, data, publish) {
  if (!existing) {
    const draft = await strapi.documents(uid).create({
      data,
      ...(publish ? { status: 'draft' } : {}),
    });
    return publish
      ? strapi.documents(uid).publish({ documentId: draft.documentId })
      : draft;
  }

  const draft = await strapi.documents(uid).update({
    documentId: existing.documentId,
    data,
    ...(publish ? { status: 'draft' } : {}),
  });
  return publish
    ? strapi.documents(uid).publish({ documentId: existing.documentId })
    : draft;
}

async function setPublicPermissions(models) {
  const publicRole = await strapi.query('plugin::users-permissions.role').findOne({
    where: { type: 'public' },
  });

  for (const model of models) {
    for (const action of ['find', 'findOne']) {
      const permissionAction = `api::${model}.${model}.${action}`;
      const existing = await strapi
        .query('plugin::users-permissions.permission')
        .findOne({ where: { action: permissionAction, role: publicRole.id } });

      if (!existing) {
        await strapi.query('plugin::users-permissions.permission').create({
          data: { action: permissionAction, role: publicRole.id },
        });
      }
    }
  }
}

async function ensureMediaFolder(name) {
  const existing = await strapi.query('plugin::upload.folder').findOne({
    where: { name },
  });
  if (existing) return existing;

  return strapi.plugin('upload').service('folder').create({
    name,
    parent: null,
  });
}

async function ensureUpload(fileName, options = {}) {
  const name = options.name || fileName.replace(/\..*$/, '');
  const existing = await strapi.query('plugin::upload.file').findOne({
    where: { name },
  });

  if (existing) {
    const existingFolderId = existing.folder?.id || existing.folder;
    if (options.folderId && existingFolderId !== options.folderId) {
      return strapi.plugin('upload').service('upload').updateFileInfo(existing.id, {
        folder: options.folderId,
      });
    }
    return existing;
  }

  const filepath = options.filepath || path.join(__dirname, '..', 'data', 'uploads', fileName);
  const stats = fs.statSync(filepath);
  const [uploaded] = await strapi
    .plugin('upload')
    .service('upload')
    .upload({
      files: {
        filepath,
        originalFileName: fileName,
        size: stats.size,
        mimetype: mime.lookup(filepath) || 'application/octet-stream',
      },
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
  if (!mediaDefinition) {
    throw new Error(`No media manifest entry exists for ${definition.key}.`);
  }

  const folder = await ensureMediaFolder(mediaDefinition.folderName);
  const files = {};

  for (const [assetKey, asset] of Object.entries(mediaDefinition.assets)) {
    const filepath = path.join(
      __dirname,
      '..',
      'data',
      'uploads',
      'marketing',
      definition.key,
      asset.filename
    );

    if (!fs.existsSync(filepath)) {
      throw new Error(
        `Missing ${filepath}. Run "npm run media:sync" before seeding marketing content.`
      );
    }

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

function link(label, href, variant = 'default') {
  return { label, href, variant, openInNewTab: false };
}

function siteNavigation(definition) {
  const navigation = {
    variant: definition.navigationVariant || 'standard',
    links: definition.navigation.map((item) => link(item.label, item.href)),
    primaryAction: definition.primaryAction,
  };

  if (definition.secondaryAction) {
    navigation.secondaryAction = definition.secondaryAction;
  }

  return navigation;
}

function siteFooter(definition) {
  return {
    description: definition.description,
    columns: [
      {
        heading: 'Explore',
        links: definition.navigation.slice(0, 2).map((item) => link(item.label, item.href)),
      },
      {
        heading: 'Connect',
        links: [link('Newsletter', '#subscribe'), link('Events', '#events')],
      },
    ],
    copyright: `© ${new Date().getFullYear()} ${definition.siteName}`,
  };
}

function createPageSections(definition, articles, events, authors, bannerImage, media) {
  const firstArticles = articles.slice(0, 3);
  const remainingArticles = articles.slice(1);
  const signalMetrics = definition.heroMetrics || [];
  const heroMediaKeys = media.definition.content.heroSlides || [];

  const hero = {
    __component: 'marketing.hero',
    anchorId: 'top',
    variant: definition.key === 'atelier' ? 'full-bleed' : definition.key === 'meridian' ? 'split' : 'orbit',
    eyebrow:
      definition.key === 'signal'
        ? 'Independent intelligence for a changing world'
        : definition.key === 'meridian'
          ? 'Forward-looking analysis'
          : 'A journal for considered living',
    heading:
      definition.key === 'signal'
        ? 'Find the signal in the noise.'
        : definition.key === 'meridian'
          ? 'Understand what is shaping the next decade.'
          : 'Ideas for a more considered way of living.',
    description: definition.description,
    slides: firstArticles.map((article, index) => {
      const signalScore = definition.articles[index]?.[6];
      const metric = signalMetrics[index];
      const slide = {
        article: connect(article),
        tagOverride: index === 0 ? 'Featured' : undefined,
        metric: metric?.value || (definition.key === 'signal' ? `${signalScore || 70}%` : undefined),
        metricLabel: metric?.label || (definition.key === 'signal' ? 'signal strength' : undefined),
      };

      if (heroMediaKeys[index]) {
        slide.imageOverride = media.files[heroMediaKeys[index]];
      }

      return slide;
    }),
    primaryCta: link(definition.key === 'signal' ? 'Explore the latest' : 'Read the latest', '#stories', 'primary'),
    secondaryCta: link('See the field guide', '#field-notes', 'secondary'),
  };

  const latestStories = {
    __component: 'marketing.article-feed',
    anchorId: 'stories',
    eyebrow: definition.key === 'signal' ? 'New this week' : 'Latest dispatches',
    heading: definition.key === 'meridian' ? 'Latest Analysis' : 'The latest stories',
    description: definition.description,
    source: 'manual',
    layout: 'grid',
    articles: connectMany(firstArticles),
    limit: 3,
    showAuthor: true,
    showCategory: true,
    showReadTime: true,
    showSignalScore: false,
    showCover: true,
    seeAllLink: link('See all stories', '#signals'),
  };

  const moreToRead = {
    __component: 'marketing.article-feed',
    anchorId: 'signals',
    eyebrow: definition.key === 'signal' ? 'The weekly signal' : 'More to read',
    heading: definition.key === 'signal' ? 'What is gathering energy.' : definition.key === 'meridian' ? 'More to Read' : "Editor's Picks",
    description: 'A curated list of useful context and ideas worth following.',
    source: 'manual',
    layout: 'list',
    articles: connectMany(remainingArticles),
    limit: 5,
    showAuthor: false,
    showCategory: definition.key !== 'meridian',
    showReadTime: definition.key === 'signal',
    showSignalScore: definition.key === 'signal',
    showCover: false,
    seeAllLink: link('Browse the archive', '#stories'),
  };

  const deeperReading = {
    __component: 'marketing.article-feed',
    anchorId: 'field-notes',
    eyebrow: definition.key === 'signal' ? 'Field notes' : definition.key === 'meridian' ? 'Long reads' : 'Long reads',
    heading: definition.key === 'signal' ? 'Go deeper.' : definition.key === 'meridian' ? 'Long Reads' : 'Selected reading',
    description: 'Long-form work for readers who want the full picture.',
    source: 'manual',
    layout: definition.key === 'meridian' ? 'list' : 'featured-stack',
    articles: connectMany(remainingArticles),
    featuredArticle: definition.key === 'meridian' ? undefined : connect(articles[articles.length - 1]),
    limit: 4,
    showAuthor: true,
    showCategory: true,
    showReadTime: true,
    showSignalScore: false,
    showCover: true,
    seeAllLink: link('Explore the archive', '#stories'),
  };

  const imageBanner = {
    __component: 'marketing.image-banner',
    anchorId: 'banner',
    eyebrow: definition.key === 'signal' ? 'A wider view' : definition.key === 'meridian' ? 'Special report' : 'Special issue',
    heading: definition.key === 'signal' ? 'Ideas are better in context.' : definition.key === 'meridian' ? "The intelligence gap: what governments don't know about their own systems" : 'The art of considered living',
    description: 'A visual pause between the stories, people, and ideas shaping the publication.',
    variant: definition.bannerVariant || 'editorial',
    image: bannerImage,
    overlay: definition.key === 'meridian' ? 'dark' : 'light',
    link: link('Keep exploring', '#subscribe', 'secondary'),
  };

  const eventFeed = {
    __component: 'marketing.event-feed',
    anchorId: 'events',
    eyebrow: 'Gatherings',
    heading: definition.key === 'signal' ? 'Make a date.' : 'Upcoming events',
    description: 'Conversations, briefings, and gatherings in the real world.',
    layout: definition.key === 'atelier' ? 'list' : 'tiles',
    events: connectMany(events),
    limit: 4,
    seeAllLink: link('View all events', '#events'),
  };

  const peopleFeed = {
    __component: 'marketing.people-feed',
    anchorId: 'people',
    eyebrow: definition.key === 'signal' ? 'The people behind the signal' : 'Contributors',
    heading: definition.key === 'signal' ? 'People worth following.' : definition.key === 'meridian' ? 'Our Analysts' : 'Meet the contributors',
    description: 'Editors, analysts, and practitioners who bring the work to life.',
    layout: definition.key === 'atelier' ? 'circles' : definition.key === 'meridian' ? 'cards' : 'meter',
    people: connectMany(authors),
    limit: 6,
    showCoverage: definition.key === 'signal',
    seeAllLink: link('Meet the full team', '#people'),
  };

  const faqSection = {
    __component: 'marketing.faq-section',
    anchorId: 'faq',
    eyebrow: 'Questions, answered',
    heading: definition.key === 'meridian' ? 'Questions' : 'Before you dive in.',
    description: 'A few useful details about the publication and its work.',
    items: definition.faq.map(([question, answer]) => ({ question, answer })),
  };

  const newsletterCta = {
    __component: 'marketing.newsletter-cta',
    anchorId: 'subscribe',
    layout: definition.ctaLayout || 'full-width',
    eyebrow: 'Stay close',
    heading: definition.key === 'signal' ? 'Keep the signal close.' : definition.key === 'meridian' ? 'Stay ahead of the world.' : 'Thoughtful stories, delivered weekly.',
    description: 'A concise briefing of the ideas and stories worth your attention.',
    buttonLabel: definition.key === 'signal' ? 'Get the brief' : 'Subscribe',
    privacyText: 'No noise. Unsubscribe anytime.',
    successMessage: 'You are on the list.',
  };

  if (definition.ctaQuote) {
    newsletterCta.quote = definition.ctaQuote;
  }

  if (definition.key === 'atelier') {
    return [
      hero,
      latestStories,
      moreToRead,
      deeperReading,
      imageBanner,
      eventFeed,
      peopleFeed,
      faqSection,
      newsletterCta,
    ];
  }

  if (definition.key === 'meridian') {
    return [
      hero,
      latestStories,
      peopleFeed,
      imageBanner,
      deeperReading,
      eventFeed,
      moreToRead,
      faqSection,
      newsletterCta,
    ];
  }

  return [
    hero,
    latestStories,
    moreToRead,
    deeperReading,
    imageBanner,
    eventFeed,
    peopleFeed,
    faqSection,
    newsletterCta,
  ];
}

async function createOrUpdateSiteContent(organization, definition) {
  const media = await seedSiteMedia(definition);
  const bannerImage = media.files[media.definition.content.banner];
  const site = await upsert(
    UIDS.site,
    { slug: definition.siteSlug },
    {
      name: definition.siteName,
      slug: definition.siteSlug,
      siteDescription: definition.description,
      organization: connect(organization),
      brandTheme: definition.brandTheme,
      navigation: siteNavigation(definition),
      footer: siteFooter(definition),
      defaultSeo: {
        metaTitle: definition.siteName,
        metaDescription: definition.description,
        shareImage: bannerImage,
      },
    }
  );

  const categoryRecords = {};
  const categoryNames = [...new Set(definition.articles.map((article) => article[4]))];
  for (const categoryName of categoryNames) {
    const slug = `${definition.key}-${categoryName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    categoryRecords[categoryName] = await upsert(
      UIDS.category,
      { slug },
      {
        name: categoryName,
        slug,
        description: `${categoryName} stories from ${definition.siteName}.`,
        site: connect(site),
      }
    );
  }

  const authorRecords = [];
  for (const [slug, name, role, bio, focus, coverage] of definition.authors) {
    authorRecords.push(
      await upsert(
        UIDS.author,
        { name },
        {
          name,
          role,
          bio,
          focus,
          coverage,
          isFeatured: true,
          avatar: media.files[media.definition.content.authors[slug]],
          site: connect(site),
        }
      )
    );
  }

  const authorByName = Object.fromEntries(authorRecords.map((author) => [author.name, author]));
  const articleRecords = [];
  for (const articleDefinition of definition.articles) {
    const [slug, title, description, contentType, categoryName, readTime, signalScore] = articleDefinition;
    const author = authorRecords[articleRecords.length % authorRecords.length];
    articleRecords.push(
      await upsert(
        UIDS.article,
        { slug },
        {
          title,
          slug,
          description,
          contentType,
          readTime,
          signalScore,
          featured: articleRecords.length === 0,
          cover: media.files[media.definition.content.articles[slug]],
          author: connect(author),
          category: connect(categoryRecords[categoryName]),
          site: connect(site),
          blocks: [
            {
              __component: 'shared.rich-text',
              body: `## ${title}\n\n${description}`,
            },
          ],
        }
      )
    );
  }

  const eventRecords = [];
  for (const eventDefinition of definition.events) {
    const [slug, title, eventType, location, startAt, timeLabel, seatsRemaining] = eventDefinition;
    eventRecords.push(
      await upsert(
        UIDS.event,
        { slug },
        {
          title,
          slug,
          eventType,
          location,
          startAt,
          timeLabel,
          seatsRemaining,
          registrationStatus: 'open',
          site: connect(site),
        }
      )
    );
  }

  const pageData = {
    title: `${definition.siteName} Homepage`,
    path: '/',
    pageType: 'home',
    site: connect(site),
    seo: {
      metaTitle: definition.siteName,
      metaDescription: definition.description,
      shareImage: bannerImage,
    },
    sections: createPageSections(
      definition,
      articleRecords,
      eventRecords,
      authorRecords,
      bannerImage,
      media
    ),
  };
  const existingHomepage = await findHomepage(site);

  if (existingHomepage) {
    await saveDocument(UIDS.page, existingHomepage, pageData, true);
  } else {
    await saveDocument(UIDS.page, null, pageData, true);
  }

  return { site, articleRecords, authorRecords, categoryRecords, eventRecords, authorByName };
}

async function run() {
  await setPublicPermissions(['site', 'page', 'article', 'author', 'category', 'event']);

  const organization = await upsert(
    UIDS.organization,
    { slug: 'marketing-concepts' },
    {
      name: 'Marketing Concepts',
      slug: 'marketing-concepts',
      description: 'Demo organization for the Atelier, Meridian, and Signal CMS concepts.',
    },
    false
  );

  for (const definition of themeDefinitions) {
    await createOrUpdateSiteContent(organization, definition);
  }
}

async function main() {
  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();
  app.log.level = 'error';

  try {
    await run();
    console.log('Marketing CMS seed completed successfully.');
    // This is a short-lived standalone process. Strapi 5.50.1 can clear the
    // global runtime before pending sanitization work finishes during
    // app.destroy(), so let the process close after all writes resolve.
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
