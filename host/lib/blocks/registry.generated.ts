const registry = {
  "blocks.hero": {
    "label": "Hero",
    "renderer": "hero",
    "editor": "hero",
    "addable": true,
    "defaults": { "anchorId": "", "presentation": "standard", "headingTreatment": "standard", "imageTreatment": "standard", "controlsTreatment": "standard", "variant": "split", "eyebrow": "", "heading": "", "description": "", "slides": [{ "tag": "", "title": "", "description": "", "image": null, "article": null, "cta": null }], "primaryCta": null, "secondaryCta": null },
    "required": ["presentation", "headingTreatment", "imageTreatment", "controlsTreatment", "variant"],
    "relations": [{ "path": "slides.*.article", "uid": "api::article.article", "kind": "single" }],
    "media": [{ "path": "slides.*.image", "required": true }],
    "links": ["slides.*.cta", "primaryCta", "secondaryCta"],
    "populate": { "slides": { "populate": { "image": true, "article": { "populate": "articleCard" }, "cta": true } }, "primaryCta": true, "secondaryCta": true }
  },
  "blocks.article-feed": {
    "label": "Article feed",
    "renderer": "articleFeed",
    "editor": "feed",
    "addable": false,
    "defaults": { "anchorId": "", "presentation": "standard", "cardTreatment": "standard", "metadataTreatment": "standard", "featuredTreatment": "standard", "eyebrow": "", "heading": "Articles", "description": "", "source": "manual", "layout": "grid", "limit": 6, "articles": [], "featuredArticle": null, "category": null, "showAuthor": true, "showFeaturedAuthor": false, "showCategory": true, "showReadTime": true, "showFeaturedReadTime": false, "showSignalScore": false, "showCover": false, "showDescription": false, "seeAllLink": null },
    "required": ["presentation", "cardTreatment", "metadataTreatment", "featuredTreatment", "heading", "source", "layout"],
    "relations": [{ "path": "articles", "uid": "api::article.article", "kind": "many" }, { "path": "featuredArticle", "uid": "api::article.article", "kind": "single" }, { "path": "category", "uid": "api::category.category", "kind": "single" }],
    "media": [],
    "links": ["seeAllLink"],
    "populate": { "articles": { "populate": "articleCard" }, "featuredArticle": { "populate": "articleCard" }, "category": { "populate": { "site": true } }, "seeAllLink": true }
  },
  "blocks.event-feed": {
    "label": "Event feed", "renderer": "eventFeed", "editor": "feed", "addable": false,
    "defaults": { "anchorId": "", "presentation": "standard", "rowTreatment": "standard", "eyebrow": "", "heading": "Events", "description": "", "layout": "tiles", "limit": 4, "events": [], "seeAllLink": null },
    "required": ["presentation", "rowTreatment", "heading", "layout"],
    "relations": [{ "path": "events", "uid": "api::event.event", "kind": "many" }], "media": [], "links": ["seeAllLink"],
    "populate": { "events": { "populate": { "cover": true, "site": true } }, "seeAllLink": true }
  },
  "blocks.people-feed": {
    "label": "People feed", "renderer": "peopleFeed", "editor": "feed", "addable": false,
    "defaults": { "anchorId": "", "presentation": "standard", "cardTreatment": "standard", "metricTreatment": "standard", "eyebrow": "", "heading": "People", "description": "", "layout": "cards", "limit": 6, "people": [], "seeAllLink": null },
    "required": ["presentation", "cardTreatment", "metricTreatment", "heading", "layout"],
    "relations": [{ "path": "people", "uid": "api::author.author", "kind": "many" }], "media": [], "links": ["seeAllLink"],
    "populate": { "people": { "populate": { "avatar": true, "site": true } }, "seeAllLink": true }
  },
  "blocks.image-banner": {
    "label": "Image banner", "renderer": "imageBanner", "editor": "imageBanner", "addable": true,
    "defaults": { "anchorId": "", "presentation": "standard", "patternTreatment": "none", "badgeTreatment": "inline", "eyebrow": "", "heading": "A new perspective", "description": "", "badgeLabel": "", "variant": "editorial", "width": "full-width", "overlay": "dark", "image": null, "link": null },
    "required": ["presentation", "patternTreatment", "badgeTreatment", "heading", "variant", "width"],
    "relations": [], "media": [{ "path": "image", "required": true }], "links": ["link"], "populate": { "image": true, "link": true }
  },
  "blocks.faq-section": {
    "label": "FAQ section", "renderer": "faq", "editor": "faq", "addable": true,
    "defaults": { "anchorId": "", "presentation": "standard", "questionTreatment": "standard", "indicatorTreatment": "plain", "eyebrow": "", "heading": "Frequently asked questions", "description": "", "items": [{ "question": "", "answer": "" }] },
    "required": ["presentation", "questionTreatment", "indicatorTreatment", "heading"],
    "relations": [], "media": [], "links": [], "populate": { "items": true }
  },
  "blocks.newsletter-cta": {
    "label": "Newsletter CTA", "renderer": "newsletter", "editor": "newsletter", "addable": true,
    "defaults": { "anchorId": "", "presentation": "standard", "layout": "full-width", "formTreatment": "standard", "quoteTreatment": "standard", "eyebrow": "", "heading": "Stay in the loop", "description": "", "emailPlaceholder": "your@email.com", "buttonLabel": "Subscribe", "privacyText": "", "successMessage": "Thanks for subscribing.", "quote": null },
    "required": ["presentation", "layout", "formTreatment", "quoteTreatment", "heading"],
    "relations": [], "media": [], "links": [], "populate": { "quote": true }
  }
} as const;

export default registry;
