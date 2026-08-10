export type CmsImage = {
  id?: number;
  documentId?: string;
  name?: string;
  alternativeText?: string | null;
  caption?: string | null;
  width?: number | null;
  height?: number | null;
  url?: string | null;
  formats?: Record<string, { url?: string | null; width?: number; height?: number }> | null;
};

export type CmsLink = {
  label: string;
  href: string;
  variant?: "default" | "primary" | "secondary";
  openInNewTab?: boolean;
};

export type CmsArticle = {
  id?: number;
  documentId?: string;
  title: string;
  description?: string | null;
  displayDate?: string | null;
  slug?: string | null;
  cover?: CmsImage | null;
  author?: CmsAuthor | null;
  category?: CmsCategory | null;
  contentType?: string | null;
  readTime?: number | null;
  featured?: boolean;
  signalScore?: number | null;
};

export type CmsAuthor = {
  name: string;
  role?: string | null;
  bio?: string | null;
  focus?: string | null;
  coverage?: number | null;
  isFeatured?: boolean;
  avatar?: CmsImage | null;
};

export type CmsCategory = {
  name: string;
  slug?: string | null;
  description?: string | null;
};

export type CmsEvent = {
  id?: number;
  documentId?: string;
  title: string;
  slug?: string | null;
  description?: string | null;
  cover?: CmsImage | null;
  eventType?: string | null;
  startAt?: string | null;
  endAt?: string | null;
  timeLabel?: string | null;
  location?: string | null;
  registrationUrl?: string | null;
  registrationStatus?: "open" | "sold-out" | "closed" | "cancelled" | null;
  seatsRemaining?: number | null;
};

export type HeroSlide = {
  tag: string;
  title: string;
  description: string;
  image?: CmsImage | null;
  article?: CmsArticle | null;
  cta?: CmsLink | null;
  metric?: string | null;
  metricLabel?: string | null;
};

export type HeroSection = {
  __component: "blocks.hero";
  sectionId?: string | null;
  anchorId?: string | null;
  presentation?: BlockPresentation;
  headingTreatment?: "standard" | "accented";
  headingAccentWord?: string | null;
  imageTreatment?: "standard" | "outlined";
  controlsTreatment?: "standard" | "framed";
  variant?: "full-bleed" | "split" | "orbit";
  eyebrow?: string | null;
  heading?: string | null;
  description?: string | null;
  slides: HeroSlide[];
  primaryCta?: CmsLink | null;
  secondaryCta?: CmsLink | null;
};

export type ArticleFeedSection = {
  __component: "blocks.article-feed";
  sectionId?: string | null;
  anchorId?: string | null;
  presentation?: BlockPresentation;
  cardTreatment?: "standard" | "technical" | "accented";
  metadataTreatment?: "standard" | "inline";
  featuredTreatment?: "standard" | "stacked";
  eyebrow?: string | null;
  heading: string;
  description?: string | null;
  source?: "manual" | "latest" | "category";
  layout?: "grid" | "list" | "carousel" | "featured-stack";
  limit?: number;
  showAuthor?: boolean;
  showCategory?: boolean;
  showReadTime?: boolean;
  showSignalScore?: boolean;
  showCover?: boolean;
  showDescription?: boolean;
  showFeaturedAuthor?: boolean;
  showFeaturedReadTime?: boolean;
  articles: CmsArticle[];
  featuredArticle?: CmsArticle | null;
  category?: CmsCategory | null;
  seeAllLink?: CmsLink | null;
};

export type EventFeedSection = {
  __component: "blocks.event-feed";
  sectionId?: string | null;
  anchorId?: string | null;
  presentation?: BlockPresentation;
  rowTreatment?: "standard" | "accented";
  eyebrow?: string | null;
  heading: string;
  description?: string | null;
  layout?: "list" | "tiles";
  limit?: number;
  events: CmsEvent[];
  seeAllLink?: CmsLink | null;
};

export type PeopleFeedSection = {
  __component: "blocks.people-feed";
  sectionId?: string | null;
  anchorId?: string | null;
  presentation?: BlockPresentation;
  cardTreatment?: "standard" | "technical" | "accented";
  metricTreatment?: "standard" | "accented";
  eyebrow?: string | null;
  heading: string;
  description?: string | null;
  layout?: "circles" | "cards" | "list" | "meter";
  limit?: number;
  showCoverage?: boolean;
  people: CmsAuthor[];
  seeAllLink?: CmsLink | null;
};

export type ImageBannerSection = {
  __component: "blocks.image-banner";
  sectionId?: string | null;
  anchorId?: string | null;
  presentation?: BlockPresentation;
  patternTreatment?: "none" | "grid" | "rings";
  badgeTreatment?: "inline" | "floating" | "inline-floating";
  eyebrow?: string | null;
  heading: string;
  description?: string | null;
  badgeLabel?: string | null;
  variant?: "editorial" | "report" | "field-guide";
  overlay?: "dark" | "light";
  width?: "full-width" | "inset";
  image?: CmsImage | null;
  link?: CmsLink | null;
};

export type FaqSection = {
  __component: "blocks.faq-section";
  sectionId?: string | null;
  anchorId?: string | null;
  presentation?: BlockPresentation;
  questionTreatment?: "standard" | "accented";
  indicatorTreatment?: "plain" | "filled";
  eyebrow?: string | null;
  heading: string;
  description?: string | null;
  items: Array<{ question: string; answer: string }>;
};

export type NewsletterSection = {
  __component: "blocks.newsletter-cta";
  sectionId?: string | null;
  anchorId?: string | null;
  presentation?: BlockPresentation;
  formTreatment?: "standard" | "technical" | "accented";
  quoteTreatment?: "standard" | "editorial";
  eyebrow?: string | null;
  heading: string;
  description?: string | null;
  emailPlaceholder?: string | null;
  buttonLabel?: string | null;
  privacyText?: string | null;
  successMessage?: string | null;
  layout?: "split" | "centered" | "full-width";
  quote?: { title?: string | null; body?: string | null; attribution?: string | null; role?: string | null } | null;
};

export type BlockPresentation = "standard" | "technical" | "accented";

export type PageSection =
  | HeroSection
  | ArticleFeedSection
  | EventFeedSection
  | PeopleFeedSection
  | ImageBannerSection
  | FaqSection
  | NewsletterSection;

export type BrandTheme = {
  backgroundColor?: string | null;
  surfaceColor?: string | null;
  surfaceAltColor?: string | null;
  textColor?: string | null;
  mutedTextColor?: string | null;
  borderColor?: string | null;
  primaryColor?: string | null;
  accentColor?: string | null;
  secondaryColor?: string | null;
  headingFont?: string | null;
  bodyFont?: string | null;
  labelFont?: string | null;
  radiusStyle?: "sharp" | "soft" | "pill";
};

export type CmsSite = {
  documentId?: string;
  editRevision?: number;
  editRegionVersions?: Record<string, string>;
  name: string;
  slug: string;
  // Reserved for future custom-domain infrastructure; tenant routing currently uses slug subdomains.
  domain?: string | null;
  siteDescription?: string | null;
  logo?: CmsImage | null;
  favicon?: CmsImage | null;
  defaultSeo?: {
    metaTitle?: string | null;
    metaDescription?: string | null;
    shareImage?: CmsImage | null;
  } | null;
  brandTheme?: BrandTheme | null;
  navigation?: {
    variant?: "standard" | "pill" | "compact";
    presentation?: BlockPresentation;
    brandMark?: "plain" | "accent-dots";
    accentRule?: boolean;
    linksAlignment?: "left" | "center" | "right";
    links: CmsLink[];
    secondaryAction?: CmsLink | null;
    primaryAction?: CmsLink | null;
  } | null;
  footer?: {
    presentation?: BlockPresentation;
    brandMark?: "plain" | "accent-dot";
    notePlacement?: "intro" | "bottom";
    description?: string | null;
    note?: string | null;
    columns: Array<{ heading: string; links: CmsLink[] }>;
    copyright?: string | null;
    legalLinks: CmsLink[];
  } | null;
};

export type CmsDashboardSite = Pick<
  CmsSite,
  "documentId" | "name" | "slug" | "domain" | "siteDescription" | "logo" | "brandTheme"
> & {
  pageCount: number;
};

export type CmsOrganization = {
  documentId?: string;
  name: string;
  slug: string;
  description?: string | null;
  siteCount: number;
};

export type CmsOrganizationDetail = {
  organization: CmsOrganization;
  sites: CmsDashboardSite[];
};

export type CmsPage = {
  documentId?: string;
  title: string;
  path: string;
  pageType?: string;
  seo?: {
    metaTitle?: string | null;
    metaDescription?: string | null;
    shareImage?: CmsImage | null;
  } | null;
  sections: PageSection[];
};

export type DeliveryData = {
  site: CmsSite;
  page: CmsPage;
  locale: "en" | "ar";
};

export type DeliveryResponse = {
  data: DeliveryData;
  meta: { delivery: "published"; siteSlug: string; path: string; locale: "en" | "ar" };
};
