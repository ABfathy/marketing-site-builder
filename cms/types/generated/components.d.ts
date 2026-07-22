import type { Schema, Struct } from '@strapi/strapi';

export interface BlocksArticleFeed extends Struct.ComponentSchema {
  collectionName: 'components_marketing_article_feeds';
  info: {
    description: 'CMS-ordered article feed. Layout controls the structure; showAuthor, showCategory, showReadTime, showSignalScore, showCover, and showDescription control optional content. Use generic designTreatment for reusable pages and a registered treatment only for curated homepages. Empty article results remove the block.';
    displayName: 'Article feed';
    icon: 'grid';
  };
  attributes: {
    anchorId: Schema.Attribute.String;
    articles: Schema.Attribute.Relation<'manyToMany', 'api::article.article'>;
    category: Schema.Attribute.Relation<'manyToOne', 'api::category.category'>;
    description: Schema.Attribute.Text;
    designTreatment: Schema.Attribute.Enumeration<
      ['generic', 'atelier', 'meridian', 'signal']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'generic'>;
    eyebrow: Schema.Attribute.String;
    featuredArticle: Schema.Attribute.Relation<
      'manyToOne',
      'api::article.article'
    >;
    heading: Schema.Attribute.String & Schema.Attribute.Required;
    layout: Schema.Attribute.Enumeration<
      ['grid', 'list', 'carousel', 'featured-stack']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'grid'>;
    limit: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 24;
          min: 1;
        },
        number
      > &
      Schema.Attribute.DefaultTo<6>;
    seeAllLink: Schema.Attribute.Component<'shared.link', false>;
    showAuthor: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    showCategory: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    showCover: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    showDescription: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    showFeaturedAuthor: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    showFeaturedReadTime: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    showReadTime: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    showSignalScore: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    source: Schema.Attribute.Enumeration<['manual', 'latest', 'category']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'manual'>;
  };
}

export interface BlocksEventFeed extends Struct.ComponentSchema {
  collectionName: 'components_marketing_event_feeds';
  info: {
    description: 'Upcoming events block. Choose list or tiles; use generic designTreatment for reusable pages and a registered treatment only for curated homepages. Events without a title are ignored and an empty result removes the block.';
    displayName: 'Event feed';
    icon: 'calendar';
  };
  attributes: {
    anchorId: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    designTreatment: Schema.Attribute.Enumeration<
      ['generic', 'atelier', 'meridian', 'signal']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'generic'>;
    events: Schema.Attribute.Relation<'manyToMany', 'api::event.event'>;
    eyebrow: Schema.Attribute.String;
    heading: Schema.Attribute.String & Schema.Attribute.Required;
    layout: Schema.Attribute.Enumeration<['list', 'tiles']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'tiles'>;
    limit: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 24;
          min: 1;
        },
        number
      > &
      Schema.Attribute.DefaultTo<4>;
    seeAllLink: Schema.Attribute.Component<'shared.link', false>;
  };
}

export interface BlocksFaqItem extends Struct.ComponentSchema {
  collectionName: 'components_marketing_faq_items';
  info: {
    displayName: 'FAQ item';
    icon: 'question';
  };
  attributes: {
    answer: Schema.Attribute.Text & Schema.Attribute.Required;
    question: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface BlocksFaqSection extends Struct.ComponentSchema {
  collectionName: 'components_marketing_faq_sections';
  info: {
    description: 'FAQ accordion. Use generic designTreatment for reusable pages and a registered treatment only for curated homepages. Invalid or incomplete question/answer items are ignored; if none remain, the block is removed.';
    displayName: 'FAQ section';
    icon: 'question';
  };
  attributes: {
    anchorId: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    designTreatment: Schema.Attribute.Enumeration<
      ['generic', 'atelier', 'meridian', 'signal']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'generic'>;
    eyebrow: Schema.Attribute.String;
    heading: Schema.Attribute.String & Schema.Attribute.Required;
    items: Schema.Attribute.Component<'blocks.faq-item', true>;
  };
}

export interface BlocksHero extends Struct.ComponentSchema {
  collectionName: 'components_marketing_heroes';
  info: {
    description: 'Responsive hero block. Choose full-bleed for an image-led opener, split for copy beside media, or orbit for the framed feature layout. Use generic for reusable pages; choose a registered designTreatment only for curated homepage styling. Missing slides or slide titles remove the block on the frontend.';
    displayName: 'Hero';
    icon: 'star';
  };
  attributes: {
    anchorId: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    designTreatment: Schema.Attribute.Enumeration<
      ['generic', 'atelier', 'meridian', 'signal']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'generic'>;
    eyebrow: Schema.Attribute.String;
    heading: Schema.Attribute.String;
    primaryCta: Schema.Attribute.Component<'shared.link', false>;
    secondaryCta: Schema.Attribute.Component<'shared.link', false>;
    slides: Schema.Attribute.Component<'blocks.hero-slide', true>;
    variant: Schema.Attribute.Enumeration<['full-bleed', 'split', 'orbit']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'split'>;
  };
}

export interface BlocksHeroSlide extends Struct.ComponentSchema {
  collectionName: 'components_marketing_hero_slides';
  info: {
    displayName: 'Hero slide';
    icon: 'picture';
  };
  attributes: {
    article: Schema.Attribute.Relation<'manyToOne', 'api::article.article'>;
    cta: Schema.Attribute.Component<'shared.link', false>;
    description: Schema.Attribute.Text & Schema.Attribute.Required;
    image: Schema.Attribute.Media<'images'> & Schema.Attribute.Required;
    metric: Schema.Attribute.String;
    metricLabel: Schema.Attribute.String;
    tag: Schema.Attribute.String & Schema.Attribute.Required;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface BlocksImageBanner extends Struct.ComponentSchema {
  collectionName: 'components_marketing_image_banners';
  info: {
    description: 'Responsive image banner. Choose full-width or inset for the outer geometry, then editorial, report, or field-guide for the visual treatment. designTreatment is only for curated homepage styling; reusable pages should use generic. Missing headings remove the block.';
    displayName: 'Image banner';
    icon: 'image';
  };
  attributes: {
    anchorId: Schema.Attribute.String;
    badgeLabel: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    designTreatment: Schema.Attribute.Enumeration<
      ['generic', 'atelier', 'meridian', 'signal']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'generic'>;
    eyebrow: Schema.Attribute.String;
    heading: Schema.Attribute.String & Schema.Attribute.Required;
    image: Schema.Attribute.Media<'images'> & Schema.Attribute.Required;
    link: Schema.Attribute.Component<'shared.link', false>;
    overlay: Schema.Attribute.Enumeration<['dark', 'light']> &
      Schema.Attribute.DefaultTo<'dark'>;
    variant: Schema.Attribute.Enumeration<
      ['editorial', 'report', 'field-guide']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'editorial'>;
    width: Schema.Attribute.Enumeration<['full-width', 'inset']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'full-width'>;
  };
}

export interface BlocksNewsletterCta extends Struct.ComponentSchema {
  collectionName: 'components_marketing_newsletter_ctas';
  info: {
    description: 'Newsletter signup block. Choose split, centered, or full-width; the selected layout remains authoritative across all brand themes. Use generic designTreatment for reusable pages and a registered treatment only for curated homepages. A missing heading removes the block.';
    displayName: 'Newsletter CTA';
    icon: 'mail';
  };
  attributes: {
    anchorId: Schema.Attribute.String;
    buttonLabel: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'Subscribe'>;
    description: Schema.Attribute.Text;
    designTreatment: Schema.Attribute.Enumeration<
      ['generic', 'atelier', 'meridian', 'signal']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'generic'>;
    emailPlaceholder: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'your@email.com'>;
    eyebrow: Schema.Attribute.String;
    heading: Schema.Attribute.String & Schema.Attribute.Required;
    layout: Schema.Attribute.Enumeration<['split', 'centered', 'full-width']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'full-width'>;
    privacyText: Schema.Attribute.String;
    quote: Schema.Attribute.Component<'shared.quote', false>;
    successMessage: Schema.Attribute.String;
  };
}

export interface BlocksPeopleFeed extends Struct.ComponentSchema {
  collectionName: 'components_marketing_people_feeds';
  info: {
    description: 'People block. Choose circles, cards, list, or meter; showCoverage is optional. Use generic designTreatment for reusable pages and a registered treatment only for curated homepages. People without a name are ignored and an empty result removes the block.';
    displayName: 'People feed';
    icon: 'user';
  };
  attributes: {
    anchorId: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    designTreatment: Schema.Attribute.Enumeration<
      ['generic', 'atelier', 'meridian', 'signal']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'generic'>;
    eyebrow: Schema.Attribute.String;
    heading: Schema.Attribute.String & Schema.Attribute.Required;
    layout: Schema.Attribute.Enumeration<
      ['circles', 'cards', 'list', 'meter']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'cards'>;
    limit: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 24;
          min: 1;
        },
        number
      > &
      Schema.Attribute.DefaultTo<6>;
    people: Schema.Attribute.Relation<'manyToMany', 'api::author.author'>;
    seeAllLink: Schema.Attribute.Component<'shared.link', false>;
    showCoverage: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
  };
}

export interface LayoutFooter extends Struct.ComponentSchema {
  collectionName: 'components_shared_footers';
  info: {
    displayName: 'Footer';
    icon: 'layout';
  };
  attributes: {
    columns: Schema.Attribute.Component<'layout.footer-column', true>;
    copyright: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    legalLinks: Schema.Attribute.Component<'shared.link', true>;
    note: Schema.Attribute.String;
  };
}

export interface LayoutFooterColumn extends Struct.ComponentSchema {
  collectionName: 'components_shared_footer_columns';
  info: {
    displayName: 'Footer column';
    icon: 'list';
  };
  attributes: {
    heading: Schema.Attribute.String & Schema.Attribute.Required;
    links: Schema.Attribute.Component<'shared.link', true>;
  };
}

export interface LayoutHeader extends Struct.ComponentSchema {
  collectionName: 'components_shared_navigations';
  info: {
    description: 'Header navigation and actions. Choose standard for an inline header or pill for a floating rounded header; this is independent of the brand theme preset.';
    displayName: 'Header';
    icon: 'menu';
  };
  attributes: {
    links: Schema.Attribute.Component<'shared.link', true>;
    linksAlignment: Schema.Attribute.Enumeration<['left', 'center', 'right']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'center'>;
    primaryAction: Schema.Attribute.Component<'shared.link', false>;
    secondaryAction: Schema.Attribute.Component<'shared.link', false>;
    variant: Schema.Attribute.Enumeration<['standard', 'pill']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
  };
}

export interface SharedBrandTheme extends Struct.ComponentSchema {
  collectionName: 'components_shared_brand_themes';
  info: {
    description: 'Semantic site tokens. Use a reference preset or custom, then tune colors, fonts, and radiusStyle without changing block content or order.';
    displayName: 'Brand theme';
    icon: 'paint-brush';
  };
  attributes: {
    accentColor: Schema.Attribute.String;
    backgroundColor: Schema.Attribute.String;
    bodyFont: Schema.Attribute.Enumeration<
      [
        'playfair-display',
        'dm-sans',
        'outfit',
        'inter',
        'syne',
        'manrope',
        'system',
      ]
    >;
    borderColor: Schema.Attribute.String;
    headingFont: Schema.Attribute.Enumeration<
      [
        'playfair-display',
        'dm-sans',
        'outfit',
        'inter',
        'syne',
        'manrope',
        'system',
      ]
    >;
    labelFont: Schema.Attribute.Enumeration<
      [
        'dm-mono',
        'playfair-display',
        'dm-sans',
        'outfit',
        'inter',
        'syne',
        'manrope',
        'system',
      ]
    > &
      Schema.Attribute.DefaultTo<'system'>;
    mutedTextColor: Schema.Attribute.String;
    preset: Schema.Attribute.Enumeration<
      ['atelier', 'meridian', 'signal', 'custom']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'signal'>;
    primaryColor: Schema.Attribute.String;
    radiusStyle: Schema.Attribute.Enumeration<['sharp', 'soft', 'pill']> &
      Schema.Attribute.DefaultTo<'soft'>;
    secondaryColor: Schema.Attribute.String;
    surfaceAltColor: Schema.Attribute.String;
    surfaceColor: Schema.Attribute.String;
    textColor: Schema.Attribute.String;
  };
}

export interface SharedLink extends Struct.ComponentSchema {
  collectionName: 'components_shared_links';
  info: {
    displayName: 'Link';
    icon: 'link';
  };
  attributes: {
    href: Schema.Attribute.String & Schema.Attribute.Required;
    label: Schema.Attribute.String & Schema.Attribute.Required;
    openInNewTab: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    variant: Schema.Attribute.Enumeration<['default', 'primary', 'secondary']> &
      Schema.Attribute.DefaultTo<'default'>;
  };
}

export interface SharedQuote extends Struct.ComponentSchema {
  collectionName: 'components_shared_quotes';
  info: {
    displayName: 'Quote';
    icon: 'indent';
  };
  attributes: {
    attribution: Schema.Attribute.String;
    body: Schema.Attribute.Text;
    role: Schema.Attribute.String;
    title: Schema.Attribute.String;
  };
}

export interface SharedSeo extends Struct.ComponentSchema {
  collectionName: 'components_shared_seos';
  info: {
    description: '';
    displayName: 'Seo';
    icon: 'allergies';
    name: 'Seo';
  };
  attributes: {
    metaDescription: Schema.Attribute.Text & Schema.Attribute.Required;
    metaTitle: Schema.Attribute.String & Schema.Attribute.Required;
    shareImage: Schema.Attribute.Media<'images'>;
  };
}

export interface SharedSlider extends Struct.ComponentSchema {
  collectionName: 'components_shared_sliders';
  info: {
    description: '';
    displayName: 'Slider';
    icon: 'address-book';
  };
  attributes: {
    files: Schema.Attribute.Media<'images', true>;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'blocks.article-feed': BlocksArticleFeed;
      'blocks.event-feed': BlocksEventFeed;
      'blocks.faq-item': BlocksFaqItem;
      'blocks.faq-section': BlocksFaqSection;
      'blocks.hero': BlocksHero;
      'blocks.hero-slide': BlocksHeroSlide;
      'blocks.image-banner': BlocksImageBanner;
      'blocks.newsletter-cta': BlocksNewsletterCta;
      'blocks.people-feed': BlocksPeopleFeed;
      'layout.footer': LayoutFooter;
      'layout.footer-column': LayoutFooterColumn;
      'layout.header': LayoutHeader;
      'shared.brand-theme': SharedBrandTheme;
      'shared.link': SharedLink;
      'shared.quote': SharedQuote;
      'shared.seo': SharedSeo;
      'shared.slider': SharedSlider;
    }
  }
}
