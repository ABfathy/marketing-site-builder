# Logic for blocks

I mainly used the following diagram when deciding what content type each element should be:

![Strapi content-type decision tree](./media/content-type-decision-guide.png)

## Organization -> Multiple sites -> Multiple pages

Each organization can have multiple sites, whether they are marketing sites, internal sites, or something else. Each site can have multiple pages, including one homepage.

Site, Page, Article, Author, Category, and Event are localized and use Strapi's draft-and-publish flow. The dashboard-only records are not localized and do not have draft and published copies.

**Organization Table:**

| Category | Type |
| --- | --- |
| name | Text (required) |
| slug | UID based on name (required) |
| description | Long text |
| sites | 1:M -> Site table |
| memberships | 1:M -> Membership table |
| invitations | 1:M -> Invitation table |
| auditEvents | 1:M -> Audit Event table |

**Site Table:**

| Category | Type |
| --- | --- |
| name | Text (required) |
| slug | UID based on name (required) |
| domain | Text (unique) |
| siteDescription | Long text |
| editRevision | Number (required, default: 0) |
| logo | Image |
| favicon | Image |
| defaultSeo | Component (Shared.Seo) |
| brandTheme | Component (Shared.BrandTheme) |
| navigation | Component (Layout.Header) |
| footer | Component (Layout.Footer) |
| organization | M:1 -> Organization table (required) |
| pages | 1:M -> Page table |
| articles | 1:M -> Article table |
| authors | 1:M -> Author table |
| categories | 1:M -> Category table |
| events | 1:M -> Event table |

**Page Table:**

| Category | Type |
| --- | --- |
| title | Text (required) |
| path | Text (required) |
| pageType | Enum (home - landing - listing - about - contact), required, default: landing |
| editRevision | Number (required, default: 0) |
| site | M:1 -> Site table (required) |
| seo | Component (Shared.Seo) |
| sections | Dynamic Zone (Hero - Article feed - Event feed - People feed - Image banner - FAQ section - Newsletter CTA) |

## Other standalone collection types

**Author Table:**

| Category | Type |
| --- | --- |
| name | Text |
| avatar | Media |
| email | Text |
| role | Text |
| bio | Long text |
| focus | Text |
| coverage | Number (0-100) |
| isFeatured | Boolean (default: false) |
| site | M:1 -> Site table (required) |
| articles | 1:M -> Article table |

**Category Table:**

| Category | Type |
| --- | --- |
| name | Text |
| slug | UID |
| articles | 1:M -> Article table |
| description | Long text |
| site | M:1 -> Site table (required) |

**User Table:**

The User and Role tables come from Strapi's Users & Permissions plugin. Organization access is held in the Membership table instead of putting one organization role directly on the user.

| Category | Type |
| --- | --- |
| username | Text |
| email | Email |
| provider | Text |
| password | Password |
| resetPasswordToken | Text |
| confirmationToken | Text |
| confirmed | Boolean |
| blocked | Boolean |
| role | M:1 -> Role table |

### Dashboard access and publishing records

These collection types support dashboard access, invitations, editing, audit history, and scheduled publishing. They are system records rather than public page content.

**Membership Table:**

| Category | Type |
| --- | --- |
| user | M:1 -> User table (required) |
| organization | M:1 -> Organization table (required) |
| role | Enum (owner - admin - editor - viewer), required, default: viewer |
| status | Enum (active - revoked), required, default: active |

**Invitation Table:**

| Category | Type |
| --- | --- |
| email | Email (required) |
| role | Enum (admin - editor - viewer), required, default: viewer |
| tokenHash | Private text (required, unique) |
| expiresAt | Datetime (required) |
| acceptedAt | Datetime |
| organization | M:1 -> Organization table (required) |
| invitedBy | M:1 -> User table (required) |
| acceptedBy | M:1 -> User table |

**Audit Event Table:**

| Category | Type |
| --- | --- |
| action | Enum (page.created - page.updated - page.published - page.unpublished - page.scheduled - page.schedule_cancelled - page.schedule_failed - membership.invited - membership.accepted - membership.revoked - membership.role_changed - site.updated), required |
| targetType | Text |
| targetDocumentId | Text |
| metadata | JSON |
| actor | M:1 -> User table (required) |
| organization | M:1 -> Organization table (required) |
| site | M:1 -> Site table |
| page | M:1 -> Page table |

**Dashboard Edit Lock Table:**

| Category | Type |
| --- | --- |
| resourceType | Enum (page - site), required |
| resourceDocumentId | Text (required) |
| locale | Enum (en - ar), required |
| regionKey | Text (required) |
| lockKey | Text (required, unique) |
| ownerUserId | Number (required) |
| leaseToken | Private text |
| lastSeenAt | Datetime (required) |
| expiresAt | Datetime (required) |

**Scheduled Publication Table:**

| Category | Type |
| --- | --- |
| organizationDocumentId | Text (required) |
| siteDocumentId | Text (required) |
| pageDocumentId | Text (required) |
| pagePath | Text (required) |
| locale | Enum (en - ar), required |
| scheduledAt | Datetime (required) |
| timezone | Text (required) |
| snapshot | JSON (required) |
| draftUpdatedAt | Datetime |
| creatorUserId | Number (required) |
| activeKey | Text (unique) |
| status | Enum (scheduled - processing - published - cancelled - failed), required, default: scheduled |
| attempts | Number (required, default: 0) |
| lockedAt | Datetime |
| executedAt | Datetime |
| cancelledAt | Datetime |
| lastError | Long text |

## 3 Designs (Atelier - Meridian - Signal)

### Header Component in Layout Group (Layout.Header)

![Header variants across Atelier, Meridian, and Signal](./media/header-component.png)

**Header Table:**

| Category | Type |
| --- | --- |
| variant | Enum (standard - pill - compact), required, default: standard |
| presentation | Enum (standard - technical - accented), required, default: standard |
| brandMark | Enum (plain - accent-dots), required, default: plain |
| accentRule | Boolean (default: false) |
| linksAlignment | Enum (left - center - right), required, default: center |
| links | Repeatable Component (Shared.Link) |
| secondaryAction | Component (Shared.Link) |
| primaryAction | Component (Shared.Link) |

### Footer Component in Layout Group (Layout.Footer + Layout.FooterColumn)

![Footer variants across Atelier, Meridian, and Signal](./media/footer-component.png)

**Footer Table:**

| Category | Type |
| --- | --- |
| presentation | Enum (standard - technical - accented), required, default: standard |
| brandMark | Enum (plain - accent-dot), required, default: plain |
| notePlacement | Enum (intro - bottom), required, default: intro |
| description | Long text |
| note | Text |
| columns | Repeatable Component (Layout.FooterColumn) |
| copyright | Text |
| legalLinks | Repeatable Component (Shared.Link) |

**Footer Column Table:**

| Category | Type |
| --- | --- |
| heading | Text (required) |
| links | Repeatable Component (Shared.Link) |

### Hero Component in Blocks Group (Blocks.Hero + Blocks.HeroSlide)

![Hero variants across Atelier, Meridian, and Signal](./media/hero-component.png)

**Hero Table:**

| Category | Type |
| --- | --- |
| sectionId | Private text |
| anchorId | Text |
| presentation | Enum (standard - technical - accented), required, default: standard |
| headingTreatment | Enum (standard - accented), required, default: standard |
| headingAccentWord | Text |
| imageTreatment | Enum (standard - outlined), required, default: standard |
| controlsTreatment | Enum (standard - framed), required, default: standard |
| variant | Enum (full-bleed - split - orbit), required, default: split |
| eyebrow | Text |
| heading | Text |
| description | Long text |
| slides | Repeatable Component (Blocks.HeroSlide) |
| primaryCta | Component (Shared.Link) |
| secondaryCta | Component (Shared.Link) |

**Hero Slide Table:**

| Category | Type |
| --- | --- |
| tag | Text (required) |
| title | Text (required) |
| description | Long text (required) |
| image | Image (required) |
| article | M:1 -> Article table |
| cta | Component (Shared.Link) |
| metric | Text |
| metricLabel | Text |

### Article Feed Component in Blocks Group (Blocks.ArticleFeed) & Article Collection Type

![Article feed and article variants](./media/article-feed-and-article.png)

**Article Feed Table:**

| Category | Type |
| --- | --- |
| sectionId | Private text |
| anchorId | Text |
| presentation | Enum (standard - technical - accented), required, default: standard |
| cardTreatment | Enum (standard - technical - accented), required, default: standard |
| metadataTreatment | Enum (standard - inline), required, default: standard |
| featuredTreatment | Enum (standard - stacked), required, default: standard |
| eyebrow | Text |
| heading | Text (required) |
| description | Long text |
| source | Enum (manual - latest - category), required, default: manual |
| layout | Enum (grid - list - carousel - featured-stack), required, default: grid |
| articles | M:M -> Article table |
| featuredArticle | M:1 -> Article table |
| category | M:1 -> Category table |
| limit | Number (1-24, default: 6) |
| showAuthor | Boolean (default: true) |
| showFeaturedAuthor | Boolean (default: false) |
| showCategory | Boolean (default: true) |
| showReadTime | Boolean (default: true) |
| showFeaturedReadTime | Boolean (default: false) |
| showSignalScore | Boolean (default: false) |
| showCover | Boolean (default: false) |
| showDescription | Boolean (default: false) |
| seeAllLink | Component (Shared.Link) |

**Article Table:**

| Category | Type |
| --- | --- |
| title | Text |
| description | Long text (maximum: 280 characters) |
| body | Rich text |
| displayDate | Date |
| slug | UID based on title |
| cover | Image |
| author | M:1 -> Author table |
| category | M:1 -> Category table |
| contentType | Enum (story - brief - feature - analysis - report - deep-dive - field-note - interview - map - toolkit - dispatch), default: story |
| readTime | Number (minimum: 1) |
| featured | Boolean (default: false) |
| signalScore | Number (0-100) |
| site | M:1 -> Site table (required) |
| blocks | Dynamic Zone (Shared.Quote - Shared.Slider) |

### Event Feed Component in Blocks Group (Blocks.EventFeed) & Event Collection Type

![Event feed and event variants](./media/event-feed-and-event.png)

**Event Feed Table:**

| Category | Type |
| --- | --- |
| sectionId | Private text |
| anchorId | Text |
| presentation | Enum (standard - technical - accented), required, default: standard |
| rowTreatment | Enum (standard - accented), required, default: standard |
| eyebrow | Text |
| heading | Text (required) |
| description | Long text |
| layout | Enum (list - tiles), required, default: tiles |
| events | M:M -> Event table |
| limit | Number (1-24, default: 4) |
| seeAllLink | Component (Shared.Link) |

**Event Table:**

| Category | Type |
| --- | --- |
| title | Text (required) |
| slug | UID based on title (required) |
| description | Long text |
| cover | Image |
| eventType | Text |
| startAt | Datetime |
| endAt | Datetime |
| timeLabel | Text |
| location | Text |
| registrationUrl | Text |
| registrationStatus | Enum (open - sold-out - closed - cancelled), default: open |
| seatsRemaining | Number (minimum: 0) |
| site | M:1 -> Site table (required) |

### FAQ Section Component in Blocks Group (Blocks.FAQSection + Blocks.FAQItem)

![FAQ section variants](./media/faq-section.png)

**FAQ Section Table:**

| Category | Type |
| --- | --- |
| sectionId | Private text |
| anchorId | Text |
| presentation | Enum (standard - technical - accented), required, default: standard |
| questionTreatment | Enum (standard - accented), required, default: standard |
| indicatorTreatment | Enum (plain - filled), required, default: plain |
| eyebrow | Text |
| heading | Text (required) |
| description | Long text |
| items | Repeatable Component (Blocks.FAQItem) |

**FAQ Item Table:**

| Category | Type |
| --- | --- |
| question | Text (required) |
| answer | Long text (required) |

### Image Banner Component in Blocks Group (Blocks.ImageBanner)

![Image banner variants](./media/image-banner.png)

**Image Banner Table:**

| Category | Type |
| --- | --- |
| sectionId | Private text |
| anchorId | Text |
| presentation | Enum (standard - technical - accented), required, default: standard |
| patternTreatment | Enum (none - grid - rings), required, default: none |
| badgeTreatment | Enum (inline - floating - inline-floating), required, default: inline |
| eyebrow | Text |
| heading | Text (required) |
| description | Long text |
| badgeLabel | Text |
| variant | Enum (editorial - report - field-guide), required, default: editorial |
| width | Enum (full-width - inset), required, default: full-width |
| image | Image (required) |
| overlay | Enum (dark - light), default: dark |
| link | Component (Shared.Link) |

### People Feed Component in Blocks Group (Blocks.PeopleFeed)

![People feed variants](./media/people-feed.png)

**People Feed Table:**

| Category | Type |
| --- | --- |
| sectionId | Private text |
| anchorId | Text |
| presentation | Enum (standard - technical - accented), required, default: standard |
| cardTreatment | Enum (standard - technical - accented), required, default: standard |
| metricTreatment | Enum (standard - accented), required, default: standard |
| eyebrow | Text |
| heading | Text (required) |
| description | Long text |
| layout | Enum (circles - cards - list - meter), required, default: cards |
| people | M:M -> Author table |
| limit | Number (1-24, default: 6) |
| showCoverage | Boolean (default: false) |
| seeAllLink | Component (Shared.Link) |

### Newsletter CTA Component in Blocks Group (Blocks.NewsletterCTA)

![Newsletter CTA variants](./media/newsletter-cta.png)

**Newsletter CTA Table:**

| Category | Type |
| --- | --- |
| sectionId | Private text |
| layout | Enum (split - centered - full-width), required, default: full-width |
| anchorId | Text |
| presentation | Enum (standard - technical - accented), required, default: standard |
| formTreatment | Enum (standard - technical - accented), required, default: standard |
| quoteTreatment | Enum (standard - editorial), required, default: standard |
| eyebrow | Text |
| heading | Text (required) |
| description | Long text |
| emailPlaceholder | Text (default: your@email.com) |
| buttonLabel | Text (default: Subscribe) |
| privacyText | Text |
| successMessage | Text |
| quote | Component (Shared.Quote) |

## Shared components

**Brand Theme Table:**

| Category | Type |
| --- | --- |
| backgroundColor | Text |
| surfaceColor | Text |
| surfaceAltColor | Text |
| textColor | Text |
| mutedTextColor | Text |
| borderColor | Text |
| primaryColor | Text |
| accentColor | Text |
| secondaryColor | Text |
| headingFont | Enum (playfair-display - dm-sans - outfit - inter - syne - manrope - system) |
| bodyFont | Enum (playfair-display - dm-sans - outfit - inter - syne - manrope - system) |
| labelFont | Enum (dm-mono - playfair-display - dm-sans - outfit - inter - syne - manrope - system), default: system |
| radiusStyle | Enum (sharp - soft - pill), default: soft |

**Link Table:**

| Category | Type |
| --- | --- |
| label | Text (required) |
| href | Text (required) |
| variant | Enum (default - primary - secondary), default: default |
| openInNewTab | Boolean (default: false) |

**Quote Table:**

| Category | Type |
| --- | --- |
| title | Text |
| body | Long text |
| attribution | Text |
| role | Text |

**SEO Table:**

| Category | Type |
| --- | --- |
| metaTitle | Text (required) |
| metaDescription | Long text (required) |
| shareImage | Image |

**Slider Table:**

| Category | Type |
| --- | --- |
| files | Multiple images |
