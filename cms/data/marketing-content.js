'use strict';

const routeSlug = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const link = (label, href = `/pages/${routeSlug(label.replace(/[↗→]/g, ''))}`, variant = 'default') => ({
  label,
  href,
  variant,
  openInNewTab: false,
});

const article = (data) => ({
  contentType: 'story',
  featured: false,
  ...data,
});

const author = (data) => ({
  isFeatured: true,
  ...data,
});

const footerColumn = (heading, labels) => ({
  heading,
  links: labels.map((label) => link(label)),
});

const atelierAuthors = [
  author({ slug: 'elena-marchetti', name: 'Elena Marchetti', role: 'Design Editor', bio: 'Covers material culture and the future of making from Milan.', mediaKey: 'author-elena' }),
  author({ slug: 'tomas-rivera', name: 'Tomás Rivera', role: 'Food & Culture', bio: 'Writes about fermentation, ritual, and regional cuisine from Mexico City.', mediaKey: 'author-tomas' }),
  author({ slug: 'nadia-okonkwo', name: 'Nadia Okonkwo', role: 'Profile Writer', bio: 'Specialises in long-form portraits of makers and independent thinkers.', mediaKey: 'author-nadia' }),
  author({ slug: 'kenji-watanabe', name: 'Kenji Watanabe', role: 'Contributing Editor', bio: 'Based in Kyoto. Reports on craft traditions across East Asia.', mediaKey: 'extra-author-kenji' }),
  author({ slug: 'amara-diallo', name: 'Amara Diallo', role: 'Photography Director', bio: 'Documentary photographer and visual strategist working globally.', mediaKey: 'extra-author-amara' }),
  author({ slug: 'lars-eriksson', name: 'Lars Eriksson', role: 'Architecture Critic', bio: 'Former curator at ArkDes. Writes on Nordic modernism and public space.', mediaKey: 'extra-author-lars' }),
];

const atelierArticles = [
  article({ slug: 'architecture-for-the-living-city', title: 'Architecture for the Living City', description: 'How a new generation of urban designers is reshaping the way we inhabit shared space.', contentType: 'feature', mediaKey: 'hero-architecture', authorSlug: null }),
  article({ slug: 'considered-objects', title: 'The Case for Considered Objects', description: 'Why the objects we surround ourselves with matter more than we think.', contentType: 'story', category: 'Design', readTime: 8, displayDate: '2026-07-10', mediaKey: 'article-considered-objects', authorSlug: 'elena-marchetti' }),
  article({ slug: 'fermentation-as-philosophy', title: 'Fermentation as Philosophy', description: 'A new class of chefs is treating time and microbes as primary ingredients.', contentType: 'feature', category: 'Food', readTime: 7, displayDate: '2026-07-08', mediaKey: 'article-fermentation', authorSlug: 'tomas-rivera' }),
  article({ slug: 'ceramicist-quiet-craft', title: "The Ceramicist's Quiet Craft", description: 'Inside the studio of a maker who turned a lifelong obsession into a global practice.', contentType: 'story', category: 'Profile', readTime: 9, displayDate: '2026-07-05', mediaKey: 'article-ceramicist', authorSlug: 'nadia-okonkwo' }),
  article({ slug: 'slow-manufacturing', title: 'On the Ethics of Slow Manufacturing', description: 'The makers changing how thoughtful products are made.', contentType: 'analysis', category: 'Industry', displayDate: '2026-07-12' }),
  article({ slug: 'nordic-light-architecture-mood', title: 'Nordic Light and the Architecture of Mood', description: 'The spaces and materials that turn northern light into an architectural language.', contentType: 'story', category: 'Architecture', displayDate: '2026-07-09' }),
  article({ slug: 'independent-bookshops-surviving', title: 'How Independent Bookshops Are Surviving', description: 'The local rituals and new models keeping independent bookshops alive.', contentType: 'story', category: 'Culture', displayDate: '2026-07-07' }),
  article({ slug: 'garden-as-political-act', title: 'The Garden as Political Act', description: 'Why growing, tending, and sharing land can be a form of civic imagination.', contentType: 'field-note', category: 'Environment', displayDate: '2026-07-04' }),
  article({ slug: 'material-sourcing-transparency', title: 'Material Sourcing in the Age of Transparency', description: 'What it means to know where the materials in our objects come from.', contentType: 'analysis', category: 'Business', displayDate: '2026-07-01' }),
  article({ slug: 'slow-revolution-japanese-joinery', title: 'The Slow Revolution in Japanese Joinery', description: 'In the mountains of Gifu, a handful of master craftspeople are keeping a thousand-year tradition not just alive, but vital. We spent a week with them to find out how.', contentType: 'deep-dive', readTime: 14, mediaKey: 'article-slow-joinery', authorSlug: 'kenji-watanabe' }),
  article({ slug: 'algorithms-choose-our-spaces', title: 'When Algorithms Choose Our Spaces', description: 'How technology is beginning to shape the rooms and streets we inhabit.', contentType: 'analysis', category: 'Technology', displayDate: '2026-07-11', mediaKey: 'extra-algorithms-spaces' }),
  article({ slug: 'rewilding-urban-fringe', title: 'Rewilding the Urban Fringe', description: 'The new edge conditions where cities and ecosystems meet.', contentType: 'field-note', category: 'Environment', displayDate: '2026-07-09', mediaKey: 'extra-rewilding-fringe' }),
  article({ slug: 'quiet-return-pattern', title: 'The Quiet Return of Pattern', description: 'Pattern is finding its way back into considered interiors and everyday objects.', contentType: 'story', category: 'Design', displayDate: '2026-07-06', mediaKey: 'extra-pattern' }),
  article({ slug: 'trading-routes-living-heritage', title: 'Trading Routes as Living Heritage', description: 'The old routes that still shape how culture, craft, and exchange move through the world.', contentType: 'dispatch', category: 'Travel', displayDate: '2026-07-03', mediaKey: 'extra-trading-routes' }),
  article({ slug: 'enduring-pull-natural-materials', title: 'The Enduring Pull of Natural Materials', description: 'Stone, timber, and clay are making a quiet return to contemporary interiors.', contentType: 'feature', mediaKey: 'hero-materials' }),
  article({ slug: 'coastal-towns-reimagined', title: 'Coastal Towns Reimagined', description: 'A survey of seaside communities that have preserved their character while embracing change.', contentType: 'feature', mediaKey: 'hero-coastal' }),
];

const atelier = {
  key: 'atelier',
  sectionOrder: ['hero', 'feed:stories', 'feed:signals', 'feed:field-notes', 'image-banner', 'event-feed', 'people-feed', 'faq', 'newsletter'],
  siteName: 'Atelier',
  siteSlug: 'atelier',
  description: 'An independent publication exploring design, craft, culture, and considered living since 2014.',
  presentation: 'standard',
  brandTheme: { backgroundColor: '#F5F1EB', surfaceColor: '#FFFFFF', surfaceAltColor: '#EDE8E0', textColor: '#18140E', mutedTextColor: '#6C6862', borderColor: '#DDD7CE', primaryColor: '#9A4527', accentColor: '#B85C38', secondaryColor: '#EDE8E0', headingFont: 'playfair-display', bodyFont: 'dm-sans', labelFont: 'dm-sans', radiusStyle: 'soft' },
  navigationVariant: 'standard',
  navigationPresentation: 'standard',
  navigationBrandMark: 'plain',
  navigationAccentRule: false,
  linksAlignment: 'center',
  navigation: [link('Features', '#stories'), link('Culture', '#field-notes'), link('Events', '#events'), link('Shop')],
  primaryAction: link('Subscribe', '#subscribe', 'primary'),
  footer: {
    presentation: 'standard',
    brandMark: 'plain',
    notePlacement: 'intro',
    description: 'An independent publication exploring design, craft, culture, and considered living since 2014.',
    columns: [footerColumn('Publication', ['Features', 'Culture', 'Design', 'Travel', 'Food']), footerColumn('Company', ['About', 'Events', 'Shop', 'Advertise', 'Contact'])],
    copyright: '© 2026 Atelier Publishing. All rights reserved.',
    legalLinks: ['Privacy', 'Terms', 'Cookies'].map((label) => link(label)),
  },
  authors: atelierAuthors,
  articles: atelierArticles,
  events: [
    { slug: 'open-studio-new-works', title: 'Open Studio: New Works in Textile', eventType: 'Exhibition', location: 'Fitzroy Studio, Melbourne', startAt: '2026-07-19T11:00:00.000Z', timeLabel: '11:00 – 18:00' },
    { slug: 'independent-publishing', title: 'Lecture: The Future of Independent Publishing', eventType: 'Talk', location: 'Whitechapel Gallery, London', startAt: '2026-07-24T19:00:00.000Z', timeLabel: '19:00 – 21:00' },
    { slug: 'annual-makers-market', title: 'Annual Makers Market — Summer Edition', eventType: 'Market', location: 'Pioneer Works, New York', startAt: '2026-08-02T10:00:00.000Z', timeLabel: '10:00 – 17:00' },
    { slug: 'natural-dye-fundamentals', title: 'Workshop: Natural Dye Fundamentals', eventType: 'Workshop', location: 'Studio Ochre, Berlin', startAt: '2026-08-15T09:00:00.000Z', timeLabel: '09:00 – 13:00' },
  ],
  hero: {
    variant: 'full-bleed',
    headingTreatment: 'standard',
    imageTreatment: 'standard',
    controlsTreatment: 'standard',
    slides: [
      { tag: 'Feature', title: 'Architecture for the Living City', description: 'How a new generation of urban designers is reshaping the way we inhabit shared space.', mediaKey: 'hero-architecture', articleSlug: 'architecture-for-the-living-city', cta: link('Read the feature →', '/articles/:slug') },
      { tag: 'Culture', title: 'The Enduring Pull of Natural Materials', description: 'Stone, timber, and clay are making a quiet return to contemporary interiors.', mediaKey: 'hero-materials', articleSlug: 'enduring-pull-natural-materials', cta: link('Read the feature →', '/articles/:slug') },
      { tag: 'Travel', title: 'Coastal Towns Reimagined', description: 'A survey of seaside communities that have preserved their character while embracing change.', mediaKey: 'hero-coastal', articleSlug: 'coastal-towns-reimagined', cta: link('Read the feature →', '/articles/:slug') },
    ],
  },
  feeds: [
    { anchorId: 'stories', heading: 'Latest Stories', layout: 'grid', articles: ['considered-objects', 'fermentation-as-philosophy', 'ceramicist-quiet-craft'], limit: 3, showAuthor: true, showCategory: true, showReadTime: false, showCover: true, seeAllLink: link('All stories', '#stories') },
    { anchorId: 'signals', heading: "Editor's Picks", layout: 'list', articles: ['slow-manufacturing', 'nordic-light-architecture-mood', 'independent-bookshops-surviving', 'garden-as-political-act', 'material-sourcing-transparency'], limit: 5, showAuthor: false, showCategory: true, showReadTime: false, showCover: false, seeAllLink: link('View all', '#signals') },
    { anchorId: 'field-notes', heading: 'In Depth', layout: 'featured-stack', articles: ['algorithms-choose-our-spaces', 'rewilding-urban-fringe', 'quiet-return-pattern', 'trading-routes-living-heritage'], featuredArticle: 'slow-revolution-japanese-joinery', limit: 4, showAuthor: false, showFeaturedAuthor: true, showCategory: true, showReadTime: false, showFeaturedReadTime: true, showCover: true, seeAllLink: link('All features', '#field-notes') },
  ],
  imageBanner: { eyebrow: 'Special Issue', heading: 'The Art of Considered Living', description: 'Our annual compendium on intentional choices — in home, work, and everyday ritual.', variant: 'editorial', width: 'full-width', mediaKey: 'banner-editorial', overlay: 'dark', link: link('Explore the issue', '#field-notes') },
  eventFeed: { eyebrow: null, heading: 'Upcoming Events', layout: 'list', events: ['open-studio-new-works', 'independent-publishing', 'annual-makers-market', 'natural-dye-fundamentals'], limit: 4, seeAllLink: link('Full calendar', '#events') },
  peopleFeed: { eyebrow: 'The Team', heading: 'Our Contributors', layout: 'circles', people: atelierAuthors.map((item) => item.slug), limit: 6, showCoverage: false, seeAllLink: link('All contributors', '#people') },
  faq: { eyebrow: null, heading: 'Common Questions', description: 'Answers about our publication, subscriptions, contributions, and events.', items: [
    { question: 'What is the editorial focus of this publication?', answer: 'We cover the intersection of design, culture, craft, and considered living. Our editorial approach is long-form and rigorously reported — we are interested in the why behind the objects, spaces, and practices that shape contemporary life.' },
    { question: 'How can I contribute or pitch a story?', answer: 'We welcome pitches from writers, photographers, and practitioners whose work aligns with our editorial mission. Please send a brief synopsis of no more than 200 words to our editorial desk. We respond to all pitches within four weeks.' },
    { question: 'Are print editions available?', answer: 'Yes. We publish four print editions per year, each focusing on a single theme. Print subscriptions are available worldwide through our shop. Back issues from the past three years remain in stock.' },
    { question: 'Do you host events or exhibitions?', answer: 'Regularly. We organize public events, studio tours, lectures, and maker markets throughout the year across multiple cities. See our events section for upcoming programming, and join our mailing list to be the first to hear of new events.' },
  ] },
  newsletter: { layout: 'split', eyebrow: 'Newsletter', heading: 'Thoughtful stories, delivered weekly.', description: 'Join 40,000 readers who receive our editorial letter every Thursday. No noise. Just considered writing.', emailPlaceholder: 'your@email.com', buttonLabel: 'Subscribe', quote: { body: 'Good design is honest. It does not make a product more innovative, powerful, or valuable than it really is.', attribution: 'Dieter Rams' } },
};

const meridianAuthors = [
  author({ slug: 'marcus-osei', name: 'Marcus Osei', role: 'Finance & Capital Markets', bio: 'Covers sovereign wealth, commodity markets, and institutional capital flows from London.', focus: 'Markets', coverage: 82, mediaKey: 'author-marcus' }),
  author({ slug: 'yuki-tanaka', name: 'Yuki Tanaka', role: 'Geopolitics Correspondent', bio: 'Based in Tokyo. Reports on Indo-Pacific strategy, trade corridors, and East Asian security.', focus: 'Geopolitics', coverage: 71, mediaKey: 'author-yuki' }),
  author({ slug: 'priya-chandran', name: 'Priya Chandran', role: 'Technology & Strategy', bio: 'Former intelligence analyst. Covers dual-use technology, AI governance, and cyber geopolitics.', focus: 'Technology', coverage: 77, mediaKey: 'author-priya' }),
  author({ slug: 'rafael-moreno', name: 'Rafael Moreno', role: 'Latin America Bureau', bio: 'Tracks political economy and resource nationalism across South and Central America from Bogotá.', mediaKey: 'extra-author-rafael' }),
  author({ slug: 'hanne-bergstrom', name: 'Hanne Bergström', role: 'Energy & Climate', bio: 'Energy transition analyst and former policy advisor. Writes from Brussels and Oslo.', mediaKey: 'extra-author-hanne' }),
  author({ slug: 'daniel-achebe', name: 'Daniel Achebe', role: 'Africa & Development', bio: 'Reports on development finance, extractive industries, and governance across sub-Saharan Africa.', mediaKey: 'extra-author-daniel' }),
];

const meridianArticles = [
  article({ slug: 'decentralised-infrastructure', title: 'The Coming Decade of Decentralised Infrastructure', description: 'How distributed systems are quietly reshaping the ownership of global supply chains — and who stands to gain.', contentType: 'analysis', category: 'Intelligence', readTime: 14, mediaKey: 'hero-infrastructure', authorSlug: null }),
  article({ slug: 'sovereign-wealth-funds', title: 'Sovereign Wealth Funds Pivot to Hard Assets', description: "After a decade of equity growth, the world's largest state funds are quietly accumulating land, infrastructure, and commodities.", contentType: 'analysis', category: 'Analysis', readTime: 10, displayDate: '2026-07-13', mediaKey: 'article-sovereign-assets', authorSlug: 'marcus-osei' }),
  article({ slug: 'deep-sea-minerals', title: 'The New Scramble for Deep-Sea Minerals', description: 'Critical mineral deposits on the ocean floor are triggering a race between states and private consortia.', contentType: 'report', category: 'Geopolitics', readTime: 12, displayDate: '2026-07-11', mediaKey: 'article-deep-sea', authorSlug: 'yuki-tanaka' }),
  article({ slug: 'ai-intelligence-cycle', title: 'AI in the Intelligence Cycle: Promise and Limit', description: 'Automation is transforming how nations gather and process intelligence — but human judgment remains the scarce resource.', contentType: 'analysis', category: 'Technology', readTime: 11, displayDate: '2026-07-09', mediaKey: 'article-ai-cycle', authorSlug: 'priya-chandran' }),
  article({ slug: 'port-geopolitical-instrument', title: 'The Port as Geopolitical Instrument', description: 'How control of maritime chokepoints has become a primary tool of statecraft in the 21st century.', contentType: 'deep-dive', category: 'Geopolitics', displayDate: '2026-07-12', mediaKey: 'extra-port' }),
  article({ slug: 'carbon-credits-accounting-problem', title: 'Carbon Credits and the Accounting Problem', description: 'Voluntary carbon markets are collapsing under scrutiny. What replaces them, and who pays the price?', contentType: 'report', category: 'Climate', displayDate: '2026-07-10', mediaKey: 'extra-carbon' }),
  article({ slug: 'water-next-fifty-years', title: 'Water Will Define the Next 50 Years', description: 'Hydrologist Dr. Fatima Al-Rashid on freshwater scarcity and transboundary conflict.', contentType: 'interview', category: 'Climate', displayDate: '2026-07-07', mediaKey: 'extra-water' }),
  article({ slug: 'semiconductor-map', title: 'The Semiconductor Map After Decoupling', description: 'Three years after the first major export controls, a new industrial geography is taking shape.', contentType: 'analysis', category: 'Technology', displayDate: '2026-07-04', mediaKey: 'article-semiconductor' }),
  article({ slug: 'non-aligned-movement', title: 'Mapping the New Non-Aligned Movement', description: 'The countries building room to manoeuvre between competing global blocs.', contentType: 'analysis', displayDate: '2026-07-13' }),
  article({ slug: 'digital-yuan-expansion', title: 'Digital Yuan: Three Years of Quiet Expansion', description: 'The digital currency project moving from experiment to infrastructure.', contentType: 'brief', displayDate: '2026-07-11' }),
  article({ slug: 'arctic-shipping-lane', title: 'Who Controls the Arctic Shipping Lane?', description: 'A strategic route is becoming a test of sovereignty, access, and climate power.', contentType: 'analysis', displayDate: '2026-07-08' }),
  article({ slug: 'space-surveillance', title: 'The Privatisation of Space Surveillance', description: 'Private infrastructure is changing who can see the world from above.', contentType: 'report', displayDate: '2026-07-05' }),
  article({ slug: 'rare-earths-diversification', title: 'Rare Earths and the Myth of Diversification', description: 'Supply-chain resilience is harder to achieve than the new language of diversification suggests.', contentType: 'analysis', displayDate: '2026-07-02' }),
];

const meridian = {
  key: 'meridian',
  sectionOrder: ['hero', 'feed:stories', 'people-feed', 'image-banner', 'feed:field-notes', 'event-feed', 'feed:signals', 'faq', 'newsletter'],
  siteName: 'Meridian',
  siteSlug: 'meridian',
  description: 'Global intelligence and strategic analysis for professionals navigating an uncertain world.',
  presentation: 'technical',
  brandTheme: { backgroundColor: '#0C0F18', surfaceColor: '#121520', surfaceAltColor: '#181C2A', textColor: '#E6E9F4', mutedTextColor: '#8A90A8', borderColor: '#1C2036', primaryColor: '#F0A500', accentColor: '#4F7CFF', secondaryColor: '#1E2234', headingFont: 'outfit', bodyFont: 'inter', labelFont: 'inter', radiusStyle: 'sharp' },
  navigationVariant: 'standard',
  navigationPresentation: 'technical',
  navigationBrandMark: 'plain',
  navigationAccentRule: true,
  linksAlignment: 'center',
  navigation: [link('Intelligence', '#stories'), link('Markets', '#signals'), link('Climate', '#field-notes'), link('Events', '#events')],
  secondaryAction: link('Sign in', '/pages/sign-in'),
  primaryAction: link('Subscribe', '#subscribe', 'primary'),
  footer: { presentation: 'technical', brandMark: 'plain', notePlacement: 'intro', description: 'Global intelligence and strategic analysis for professionals navigating an uncertain world.', columns: [footerColumn('Coverage', ['Intelligence', 'Markets', 'Climate', 'Technology', 'Geopolitics']), footerColumn('Company', ['About', 'Events', 'Careers', 'Press', 'Contact']), footerColumn('Subscribe', ['Individual', 'Team', 'Enterprise', 'Free Trial', 'Gift'])], copyright: '© 2026 Meridian Intelligence Ltd. All rights reserved.', legalLinks: ['Privacy', 'Terms', 'Cookies'].map((label) => link(label)) },
  authors: meridianAuthors,
  articles: meridianArticles,
  events: [
    { slug: 'meridian-summit', title: 'Meridian Summit: Energy Transition', eventType: 'Summit', location: 'Oslo, Norway', startAt: '2026-07-21T09:00:00.000Z' },
    { slug: 'indo-pacific-briefing', title: 'Briefing: Indo-Pacific Trade Routes', eventType: 'Briefing', location: 'Singapore', startAt: '2026-07-28T14:00:00.000Z' },
    { slug: 'sovereign-ai-policy', title: 'Round Table: Sovereign AI Policy', eventType: 'Round Table', location: 'Brussels, EU', startAt: '2026-08-05T09:00:00.000Z' },
    { slug: 'africa-infrastructure-decade', title: "Forum: Africa's Infrastructure Decade", eventType: 'Forum', location: 'Nairobi, Kenya', startAt: '2026-08-19T09:00:00.000Z' },
  ],
  hero: { variant: 'split', headingTreatment: 'standard', imageTreatment: 'outlined', controlsTreatment: 'standard', eyebrow: null, heading: null, description: null, slides: [
    { tag: 'Intelligence', title: 'The Coming Decade of Decentralised Infrastructure', description: 'How distributed systems are quietly reshaping the ownership of global supply chains — and who stands to gain.', mediaKey: 'hero-infrastructure', articleSlug: 'decentralised-infrastructure', cta: link('Read the full report →', '/articles/:slug') },
    { tag: 'Markets', title: 'Capital Flows in a Multipolar World', description: 'Investment patterns are fragmenting along geopolitical lines. Our analysts map the new terrain.', mediaKey: 'hero-capital', cta: link('Read the full report →', '/articles/:slug') },
    { tag: 'Climate', title: 'The Transition Economy and Its Hidden Costs', description: 'Green infrastructure promises are running into material realities. A ground-level investigation.', mediaKey: 'hero-climate', cta: link('Read the full report →', '/articles/:slug') },
  ] },
  feeds: [
    { anchorId: 'stories', heading: 'Latest Analysis', layout: 'grid', articles: ['sovereign-wealth-funds', 'deep-sea-minerals', 'ai-intelligence-cycle'], limit: 3, showAuthor: true, showCategory: true, showReadTime: false, showCover: true, seeAllLink: link('All reports', '#stories') },
    { anchorId: 'field-notes', heading: 'Long Reads', layout: 'list', articles: ['port-geopolitical-instrument', 'carbon-credits-accounting-problem', 'water-next-fifty-years', 'semiconductor-map'], limit: 4, showAuthor: false, showCategory: true, showReadTime: false, showCover: true, showDescription: true, seeAllLink: link('All features', '#field-notes') },
    { anchorId: 'signals', heading: 'More to Read', layout: 'list', articles: ['non-aligned-movement', 'digital-yuan-expansion', 'arctic-shipping-lane', 'space-surveillance', 'rare-earths-diversification'], limit: 5, showAuthor: false, showCategory: false, showReadTime: false, showCover: false, seeAllLink: link('View all', '#signals') },
  ],
  imageBanner: { eyebrow: 'Special Report', heading: "The Intelligence Gap: What Governments Don't Know About Their Own Systems", description: null, variant: 'report', width: 'inset', mediaKey: 'banner-report', overlay: 'dark', link: link('Access the full report', '#subscribe') },
  eventFeed: { eyebrow: null, heading: 'Upcoming Events', layout: 'tiles', events: ['meridian-summit', 'indo-pacific-briefing', 'sovereign-ai-policy', 'africa-infrastructure-decade'], limit: 4, seeAllLink: link('Full schedule', '#events') },
  peopleFeed: { eyebrow: 'Voices', heading: 'Our Analysts', layout: 'cards', people: meridianAuthors.map((item) => item.slug), limit: 6, showCoverage: false, seeAllLink: link('Full roster', '#people') },
  faq: { eyebrow: null, heading: 'Questions', description: 'Everything you need to know about Meridian subscriptions, access, and content.', items: [
    { question: 'Who is Meridian written for?', answer: 'Meridian is for professionals — investors, policy practitioners, strategists, and senior executives — who need rigorous, forward-looking analysis of the forces shaping global affairs. We write for informed readers, not generalists.' },
    { question: 'How often is content published?', answer: 'We publish five to seven pieces per week, with a flagship weekly briefing every Monday morning. Subscribers also receive curated market digests and access to our archive of more than 3,000 reports.' },
    { question: 'What subscription tiers are available?', answer: 'We offer an Individual tier, a Team tier (up to 15 users with shared briefing tools), and an Enterprise tier with API access, custom research requests, and onboarding for large organisations.' },
    { question: 'Do you offer trial access?', answer: 'Yes. New subscribers can access a 14-day free trial of our Individual tier, including full archive access and the weekly briefing. No credit card required to begin.' },
  ] },
  newsletter: { layout: 'centered', eyebrow: null, heading: 'Stay ahead of the world.', description: 'Meridian subscribers get rigorous analysis, weekly briefings, and early access to special reports — before the rest of the world catches up.', emailPlaceholder: 'your@email.com', buttonLabel: 'Subscribe', privacyText: '14-day free trial. No credit card required.' },
};

const signalAuthors = [
  author({ slug: 'mina-park', name: 'Mina Park', role: 'Place & Belonging', bio: 'Maps the social details that make public life feel possible.', focus: 'Cities', coverage: 82, mediaKey: 'author-mina' }),
  author({ slug: 'jon-bell', name: 'Jon Bell', role: 'Food Systems', bio: 'Follows the people changing how ingredients move through a city.', focus: 'Food', coverage: 68, mediaKey: 'author-jon' }),
  author({ slug: 'aya-mensah', name: 'Aya Mensah', role: 'Open Technology', bio: 'Reports on public tools, useful software, and the people behind them.', focus: 'Tech', coverage: 74, mediaKey: 'author-aya' }),
  author({ slug: 'luca-costa', name: 'Luca Costa', role: 'Climate & Craft', bio: 'Writes about repair, materials, and resilient ways of making.', focus: 'Climate', coverage: 59, mediaKey: 'author-luca' }),
  author({ slug: 'samira-el-hadi', name: 'Samira El-Hadi', role: 'Field Research', bio: 'Builds the evidence behind Signal’s city and culture stories.', focus: 'Research', coverage: 91, mediaKey: 'extra-author-samira' }),
  author({ slug: 'theo-reed', name: 'Theo Reed', role: 'Visual Editor', bio: 'Turns complex systems into images, maps, and generous explanations.', focus: 'Visuals', coverage: 77, mediaKey: 'extra-author-theo' }),
  author({ slug: 'signal-research-desk', name: 'Signal Research Desk', role: 'Research Desk', bio: 'The editorial team behind Signal’s field guides and briefings.', focus: 'Research', coverage: 100 }),
];

const signalArticles = [
  article({ slug: 'cities-learning-to-breathe', title: 'The Cities Learning to Breathe Again', description: 'A field guide to the small, stubborn ideas making urban life more generous.', contentType: 'feature', category: 'Cities', mediaKey: 'hero-cities' }),
  article({ slug: 'soft-infrastructure', title: 'The Soft Infrastructure of a Good Neighborhood', description: 'Libraries, benches, shade, and the overlooked details that make a place feel like yours.', contentType: 'story', category: 'Design', readTime: 8, displayDate: '2026-07-15', signalScore: 82, mediaKey: 'article-soft-infrastructure', authorSlug: 'mina-park' }),
  article({ slug: 'growers-bringing-flavor', title: 'The Growers Bringing Flavor Back to the Edge', description: 'Small farms are finding a new role inside the city—and a new audience at the table.', contentType: 'field-note', category: 'Food systems', readTime: 6, displayDate: '2026-07-12', signalScore: 71, mediaKey: 'article-growers', authorSlug: 'jon-bell' }),
  article({ slug: 'open-source-everything', title: 'The Human Side of Open Source Everything', description: 'Inside the communities building public tools for the problems private platforms ignore.', contentType: 'story', category: 'Technology', readTime: 11, displayDate: '2026-07-09', signalScore: 74, mediaKey: 'article-open-source', authorSlug: 'aya-mensah' }),
  article({ slug: 'repair-cafes', title: 'Why Repair Cafés Are Becoming Civic Rooms', description: 'A field note on repair, access, and belonging.', contentType: 'brief', category: 'Culture', displayDate: '2026-07-14', signalScore: 86 }),
  article({ slug: 'last-mile-library', title: 'A Field Note from the Last-Mile Library', description: 'The libraries finding new ways to make access feel local.', contentType: 'field-note', category: 'Access', displayDate: '2026-07-11', signalScore: 71 }),
  article({ slug: 'street-market-climate-tool', title: 'Can a Street Market Be a Climate Tool?', description: 'The everyday exchange that can make a city more resilient.', contentType: 'analysis', category: 'Climate', displayDate: '2026-07-08', signalScore: 64 }),
  article({ slug: 'communal-table', title: 'The Quiet Return of the Communal Table', description: 'What shared meals reveal about how places learn to share well.', contentType: 'story', category: 'Food', displayDate: '2026-07-05', signalScore: 53 }),
  article({ slug: 'places-share-well', title: 'What We Learn from Places That Share Well', description: 'A research note on the social infrastructure of generosity.', contentType: 'analysis', category: 'Research', displayDate: '2026-07-02', signalScore: 42 }),
  article({ slug: 'new-commons', title: 'The New Commons', description: 'Across six cities, people are rebuilding the spaces between private and public life. This is a guide to what they are making—and why it works.', contentType: 'deep-dive', category: 'Research', readTime: 16, mediaKey: 'article-commons', authorSlug: 'signal-research-desk' }),
  article({ slug: 'neighborhoods-most-shade', title: 'The Neighborhoods with the Most Shade', description: 'A map of the small interventions making hot streets more generous.', contentType: 'map', category: 'Cities', displayDate: '2026-07-13', mediaKey: 'article-repair-cafes', authorSlug: 'mina-park' }),
  article({ slug: 'start-with-what-people-know', title: '“Start with What People Already Know”', description: 'A conversation about designing from lived knowledge.', contentType: 'interview', category: 'Research', displayDate: '2026-07-10', mediaKey: 'extra-commons-interview' }),
  article({ slug: 'starter-kit-shared-space', title: 'A Starter Kit for Shared Space', description: 'Practical prompts for making a room, street, or table more available to others.', contentType: 'toolkit', category: 'Design', displayDate: '2026-07-06', mediaKey: 'extra-shared-space-toolkit' }),
  article({ slug: 'notes-night-bus', title: 'Notes from the Night Bus', description: 'What a city reveals when its routes keep moving after dark.', contentType: 'dispatch', category: 'Cities', displayDate: '2026-07-03', mediaKey: 'hero-cities' }),
];

const signal = {
  key: 'signal',
  sectionOrder: ['hero', 'feed:stories', 'feed:signals', 'feed:field-notes', 'image-banner', 'event-feed', 'people-feed', 'faq', 'newsletter'],
  siteName: 'Signal',
  siteSlug: 'signal',
  description: 'An independent publication for people making sense of what comes next.',
  presentation: 'accented',
  brandTheme: { backgroundColor: '#F3F7F2', surfaceColor: '#FFFFFF', surfaceAltColor: '#E5EEE8', textColor: '#112A34', mutedTextColor: '#4D675F', borderColor: '#C9D9D2', primaryColor: '#2456F5', accentColor: '#FF725C', secondaryColor: '#D8F36A', headingFont: 'syne', bodyFont: 'manrope', labelFont: 'dm-mono', radiusStyle: 'pill' },
  navigationVariant: 'pill',
  navigationPresentation: 'accented',
  navigationBrandMark: 'accent-dots',
  navigationAccentRule: false,
  linksAlignment: 'center',
  navigation: [link('Stories', '#stories'), link('Signals', '#signals'), link('Field notes', '#field-notes'), link('People', '#people')],
  primaryAction: link('Get the brief', '#subscribe', 'primary'),
  footer: { presentation: 'accented', brandMark: 'accent-dot', notePlacement: 'bottom', description: 'An independent publication for people making sense of what comes next.', columns: [footerColumn('Explore', ['Stories', 'The weekly signal', 'Field notes']), footerColumn('Connect', ['Newsletter', 'Gatherings', 'Our people']), footerColumn('Elsewhere', ['Instagram ↗', 'LinkedIn ↗', 'Are.na ↗'])], copyright: '© 2026 Signal Journal', note: 'Made for the useful optimists.' },
  authors: signalAuthors,
  articles: signalArticles,
  events: [
    { slug: 'signal-salon', title: 'Signal Salon: Designing for Belonging', eventType: 'Conversation', location: 'The Tram Depot, Lisbon', startAt: '2026-07-19T18:30:00.000Z', timeLabel: '18:30', seatsRemaining: 12 },
    { slug: 'open-table', title: 'Open Table: Food Beyond the Grocery Store', eventType: 'Gathering', location: 'Online + 4 cities', startAt: '2026-07-24T19:00:00.000Z', timeLabel: '19:00' },
    { slug: 'living-street', title: 'Walkshop: Reading the Living Street', eventType: 'Walkshop', location: 'Cairo, Egypt', startAt: '2026-08-02T08:00:00.000Z', timeLabel: '08:00', seatsRemaining: 8 },
    { slug: 'commons-assembly', title: 'The Commons Assembly', eventType: 'Assembly', location: 'The Old Power Station, London', startAt: '2026-08-15T10:00:00.000Z', timeLabel: '10:00' },
  ],
  hero: { variant: 'orbit', headingTreatment: 'accented', headingAccentWord: 'signal', imageTreatment: 'outlined', controlsTreatment: 'standard', eyebrow: 'Independent intelligence for a changing world', heading: 'Find the signal in the noise.', description: 'Stories, people, and practical ideas for anyone building a more livable future. A weekly read for curious citizens and useful optimists.', primaryCta: link('Explore the latest', '#stories', 'primary'), secondaryCta: link('See the field guide', '#field-notes', 'secondary'), slides: [
    { tag: 'Cover story', title: 'The cities learning to breathe again', description: 'A field guide to the small, stubborn ideas making urban life more generous.', mediaKey: 'hero-cities', articleSlug: 'cities-learning-to-breathe', metric: '7 cities', metricLabel: 'in the study' },
    { tag: 'Systems', title: 'What happens when the grid gets local', description: 'Neighborhood-scale energy is moving from experiment to everyday infrastructure.', mediaKey: 'hero-local-grid', metric: '42%', metricLabel: 'less peak demand' },
    { tag: 'Culture', title: 'A new language for making things', description: 'The builders, growers, and artists turning repair into a creative practice.', mediaKey: 'hero-making', metric: '18 makers', metricLabel: 'in the network' },
  ] },
  feeds: [
    { anchorId: 'stories', eyebrow: 'Fresh from the desk', heading: 'Latest stories', description: 'Three ways into the week’s most interesting conversations.', layout: 'grid', articles: ['soft-infrastructure', 'growers-bringing-flavor', 'open-source-everything'], limit: 3, showAuthor: true, showCategory: true, showReadTime: true, showCover: true },
    { anchorId: 'signals', eyebrow: 'The weekly signal', heading: 'What’s gathering energy.', description: 'A quick read on the ideas moving from the margins into the middle. The meter shows editorial momentum this week.', layout: 'list', articles: ['repair-cafes', 'last-mile-library', 'street-market-climate-tool', 'communal-table', 'places-share-well'], limit: 5, showAuthor: false, showCategory: true, showReadTime: false, showSignalScore: true, showCover: false },
    { anchorId: 'field-notes', eyebrow: 'Take your time', heading: 'Field notes', layout: 'featured-stack', articles: ['neighborhoods-most-shade', 'start-with-what-people-know', 'starter-kit-shared-space', 'notes-night-bus'], featuredArticle: 'new-commons', limit: 4, showAuthor: false, showFeaturedAuthor: true, showCategory: true, showReadTime: false, showFeaturedReadTime: true, showCover: true, seeAllLink: link('Explore the archive', '#field-notes') },
  ],
  imageBanner: { eyebrow: 'Signal special / 2026', heading: 'A better future is already under construction.', description: 'Meet the people making small, visible changes that add up to a different way of living together.', badgeLabel: 'Read slowly ↘', variant: 'field-guide', width: 'full-width', mediaKey: 'banner-field-guide', overlay: 'dark', link: link('Open the special report', '#field-notes') },
  eventFeed: { eyebrow: 'Offline, on purpose', heading: 'Make a date.', layout: 'tiles', events: ['signal-salon', 'open-table', 'living-street', 'commons-assembly'], limit: 4, seeAllLink: link('View all gatherings', '#events') },
  peopleFeed: { eyebrow: 'The people behind the signal', heading: 'Follow a point of view.', description: 'Meet the editors, researchers, and visual thinkers shaping the conversation.', layout: 'meter', people: signalAuthors.slice(0, 6).map((item) => item.slug), limit: 6, showCoverage: true },
  faq: { eyebrow: 'Good questions welcome', heading: 'Before you dive in.', description: 'A few useful details about the publication, the archive, and what comes with a Signal subscription.', items: [
    { question: 'What does Signal cover?', answer: 'Signal looks at the ideas, tools, and people changing everyday life from the ground up. We report across cities, culture, technology, food, and climate with an emphasis on useful context.' },
    { question: 'How is the weekly signal scored?', answer: 'Our editorial team scores each story for reader momentum, evidence depth, and practical relevance. It is a simple way to see which ideas are gathering energy—not a popularity contest.' },
    { question: 'Can I use Signal in my organisation?', answer: 'Yes. Teams can share a workspace, save field guides, and use our briefing archive for research and workshops. We also build custom briefings for civic, creative, and product teams.' },
    { question: 'Do you accept story pitches?', answer: 'We do. Send a short note with the idea, why it matters now, and where you would report it from. We are especially interested in stories with a clear point of view and a real place to start.' },
  ] },
  newsletter: { layout: 'full-width', eyebrow: 'One good email / every Thursday', heading: 'Keep the signal close.', description: 'A compact briefing of the week’s best ideas, plus one question worth carrying into the weekend. No noise, no inbox theater.', emailPlaceholder: 'your@email.com', buttonLabel: 'Join Signal ↗', successMessage: 'You’re on the list. See you Thursday.' },
};

module.exports = { themes: [atelier, meridian, signal] };
