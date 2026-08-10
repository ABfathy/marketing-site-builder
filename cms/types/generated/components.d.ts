import type { Schema, Struct } from '@strapi/strapi';

export interface BlocksArticleFeed extends Struct.ComponentSchema {
  collectionName: 'components_marketing_article_feeds';
  info: {
    description: 'CMS-ordered article feed. Layout and presentation controls are independent of the global Site theme. Empty article results remove the block.';
    displayName: 'Article feed';
    icon: 'grid';
  };
  attributes: {
    anchorId: Schema.Attribute.String;
    articles: Schema.Attribute.Relation<'manyToMany', 'api::article.article'>;
    cardTreatment: Schema.Attribute.Enumeration<
      ['standard', 'technical', 'accented']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    category: Schema.Attribute.Relation<'manyToOne', 'api::category.category'>;
    description: Schema.Attribute.Text;
    eyebrow: Schema.Attribute.String;
    featuredArticle: Schema.Attribute.Relation<
      'manyToOne',
      'api::article.article'
    >;
    featuredTreatment: Schema.Attribute.Enumeration<['standard', 'stacked']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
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
    metadataTreatment: Schema.Attribute.Enumeration<['standard', 'inline']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    presentation: Schema.Attribute.Enumeration<
      ['standard', 'technical', 'accented']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    sectionId: Schema.Attribute.String &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 96;
      }>;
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
    description: 'Upcoming events block. Choose a layout and row presentation. Events without a title are ignored and an empty result removes the block.';
    displayName: 'Event feed';
    icon: 'calendar';
  };
  attributes: {
    anchorId: Schema.Attribute.String;
    description: Schema.Attribute.Text;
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
    presentation: Schema.Attribute.Enumeration<
      ['standard', 'technical', 'accented']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    rowTreatment: Schema.Attribute.Enumeration<['standard', 'accented']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    sectionId: Schema.Attribute.String &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 96;
      }>;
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
    description: 'FAQ accordion. Choose question and indicator presentation. Invalid or incomplete question/answer items are ignored; if none remain, the block is removed.';
    displayName: 'FAQ section';
    icon: 'question';
  };
  attributes: {
    anchorId: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    eyebrow: Schema.Attribute.String;
    heading: Schema.Attribute.String & Schema.Attribute.Required;
    indicatorTreatment: Schema.Attribute.Enumeration<['plain', 'filled']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'plain'>;
    items: Schema.Attribute.Component<'blocks.faq-item', true>;
    presentation: Schema.Attribute.Enumeration<
      ['standard', 'technical', 'accented']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    questionTreatment: Schema.Attribute.Enumeration<['standard', 'accented']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    sectionId: Schema.Attribute.String &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 96;
      }>;
  };
}

export interface BlocksHero extends Struct.ComponentSchema {
  collectionName: 'components_marketing_heroes';
  info: {
    description: 'Responsive hero block. Choose a layout variant and neutral presentation controls. Missing slides or slide titles remove the block on the frontend.';
    displayName: 'Hero';
    icon: 'star';
  };
  attributes: {
    anchorId: Schema.Attribute.String;
    controlsTreatment: Schema.Attribute.Enumeration<['standard', 'framed']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    description: Schema.Attribute.Text;
    eyebrow: Schema.Attribute.String;
    heading: Schema.Attribute.String;
    headingAccentWord: Schema.Attribute.String;
    headingTreatment: Schema.Attribute.Enumeration<['standard', 'accented']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    imageTreatment: Schema.Attribute.Enumeration<['standard', 'outlined']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    presentation: Schema.Attribute.Enumeration<
      ['standard', 'technical', 'accented']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    primaryCta: Schema.Attribute.Component<'shared.link', false>;
    secondaryCta: Schema.Attribute.Component<'shared.link', false>;
    sectionId: Schema.Attribute.String &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 96;
      }>;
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
    description: 'Responsive image banner. Choose width, overlay, structural variant, pattern, and badge presentation. Missing headings remove the block.';
    displayName: 'Image banner';
    icon: 'image';
  };
  attributes: {
    anchorId: Schema.Attribute.String;
    badgeLabel: Schema.Attribute.String;
    badgeTreatment: Schema.Attribute.Enumeration<
      ['inline', 'floating', 'inline-floating']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'inline'>;
    description: Schema.Attribute.Text;
    eyebrow: Schema.Attribute.String;
    heading: Schema.Attribute.String & Schema.Attribute.Required;
    image: Schema.Attribute.Media<'images'> & Schema.Attribute.Required;
    link: Schema.Attribute.Component<'shared.link', false>;
    overlay: Schema.Attribute.Enumeration<['dark', 'light']> &
      Schema.Attribute.DefaultTo<'dark'>;
    patternTreatment: Schema.Attribute.Enumeration<['none', 'grid', 'rings']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'none'>;
    presentation: Schema.Attribute.Enumeration<
      ['standard', 'technical', 'accented']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    sectionId: Schema.Attribute.String &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 96;
      }>;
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
    description: 'Newsletter signup block. Choose a layout and form presentation. A missing heading removes the block.';
    displayName: 'Newsletter CTA';
    icon: 'mail';
  };
  attributes: {
    anchorId: Schema.Attribute.String;
    buttonLabel: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'Subscribe'>;
    description: Schema.Attribute.Text;
    emailPlaceholder: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'your@email.com'>;
    eyebrow: Schema.Attribute.String;
    formTreatment: Schema.Attribute.Enumeration<
      ['standard', 'technical', 'accented']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    heading: Schema.Attribute.String & Schema.Attribute.Required;
    layout: Schema.Attribute.Enumeration<['split', 'centered', 'full-width']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'full-width'>;
    presentation: Schema.Attribute.Enumeration<
      ['standard', 'technical', 'accented']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    privacyText: Schema.Attribute.String;
    quote: Schema.Attribute.Component<'shared.quote', false>;
    quoteTreatment: Schema.Attribute.Enumeration<['standard', 'editorial']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    sectionId: Schema.Attribute.String &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 96;
      }>;
    successMessage: Schema.Attribute.String;
  };
}

export interface BlocksPeopleFeed extends Struct.ComponentSchema {
  collectionName: 'components_marketing_people_feeds';
  info: {
    description: 'People block. Choose a layout and card presentation; showCoverage is optional. People without a name are ignored and an empty result removes the block.';
    displayName: 'People feed';
    icon: 'user';
  };
  attributes: {
    anchorId: Schema.Attribute.String;
    cardTreatment: Schema.Attribute.Enumeration<
      ['standard', 'technical', 'accented']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    description: Schema.Attribute.Text;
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
    metricTreatment: Schema.Attribute.Enumeration<['standard', 'accented']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    people: Schema.Attribute.Relation<'manyToMany', 'api::author.author'>;
    presentation: Schema.Attribute.Enumeration<
      ['standard', 'technical', 'accented']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    sectionId: Schema.Attribute.String &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 96;
      }>;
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
    brandMark: Schema.Attribute.Enumeration<['plain', 'accent-dot']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'plain'>;
    columns: Schema.Attribute.Component<'layout.footer-column', true>;
    copyright: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    legalLinks: Schema.Attribute.Component<'shared.link', true>;
    note: Schema.Attribute.String;
    notePlacement: Schema.Attribute.Enumeration<['intro', 'bottom']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'intro'>;
    presentation: Schema.Attribute.Enumeration<
      ['standard', 'technical', 'accented']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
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
    description: 'Header navigation and actions. Choose a structural variant and neutral presentation options; all values are independent of the Site theme tokens.';
    displayName: 'Header';
    icon: 'menu';
  };
  attributes: {
    accentRule: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    brandMark: Schema.Attribute.Enumeration<['plain', 'accent-dots']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'plain'>;
    links: Schema.Attribute.Component<'shared.link', true>;
    linksAlignment: Schema.Attribute.Enumeration<['left', 'center', 'right']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'center'>;
    presentation: Schema.Attribute.Enumeration<
      ['standard', 'technical', 'accented']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
    primaryAction: Schema.Attribute.Component<'shared.link', false>;
    secondaryAction: Schema.Attribute.Component<'shared.link', false>;
    variant: Schema.Attribute.Enumeration<['standard', 'pill', 'compact']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'standard'>;
  };
}

export interface SharedBrandTheme extends Struct.ComponentSchema {
  collectionName: 'components_shared_brand_themes';
  info: {
    description: 'Global semantic Site tokens. Choose approved fonts and tune colors and shape without changing page content or block layout.';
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
