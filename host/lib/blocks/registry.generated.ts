const registry = {
  "blocks.hero": {
    "label": "Hero",
    "renderer": "hero",
    "editor": "hero",
    "addable": true,
    "defaults": {
      "anchorId": "",
      "presentation": "standard",
      "headingTreatment": "standard",
      "imageTreatment": "standard",
      "controlsTreatment": "standard",
      "variant": "split",
      "eyebrow": "",
      "heading": "",
      "description": "",
      "slides": [
        {
          "tag": "",
          "title": "",
          "description": "",
          "image": null,
          "article": null,
          "cta": null
        }
      ],
      "primaryCta": null,
      "secondaryCta": null
    },
    "relations": [
      {
        "path": "slides.*.article",
        "uid": "api::article.article",
        "kind": "single"
      }
    ],
    "media": [
      {
        "path": "slides.*.image",
        "required": true
      }
    ],
    "links": [
      "slides.*.cta",
      "primaryCta",
      "secondaryCta"
    ],
    "populate": {
      "slides": {
        "populate": {
          "image": true,
          "article": {
            "populate": "articleCard"
          },
          "cta": true
        }
      },
      "primaryCta": true,
      "secondaryCta": true
    },
    "fields": {
      "presentation": {
        "options": [
          "standard",
          "technical",
          "accented"
        ]
      },
      "headingTreatment": {
        "options": [
          "standard",
          "accented"
        ]
      },
      "imageTreatment": {
        "options": [
          "standard",
          "outlined"
        ]
      },
      "controlsTreatment": {
        "options": [
          "standard",
          "framed"
        ]
      },
      "variant": {
        "options": [
          "full-bleed",
          "split",
          "orbit"
        ]
      }
    },
    "required": [
      "presentation",
      "headingTreatment",
      "imageTreatment",
      "controlsTreatment",
      "variant",
      "slides.*.tag",
      "slides.*.title",
      "slides.*.description"
    ]
  },
  "blocks.article-feed": {
    "label": "Article feed",
    "renderer": "articleFeed",
    "editor": "feed",
    "addable": false,
    "defaults": {
      "anchorId": "",
      "presentation": "standard",
      "cardTreatment": "standard",
      "metadataTreatment": "standard",
      "featuredTreatment": "standard",
      "eyebrow": "",
      "heading": "Articles",
      "description": "",
      "source": "manual",
      "layout": "grid",
      "limit": 6,
      "articles": [],
      "featuredArticle": null,
      "category": null,
      "showAuthor": true,
      "showFeaturedAuthor": false,
      "showCategory": true,
      "showReadTime": true,
      "showFeaturedReadTime": false,
      "showSignalScore": false,
      "showCover": false,
      "showDescription": false,
      "seeAllLink": null
    },
    "relations": [
      {
        "path": "articles",
        "uid": "api::article.article",
        "kind": "many"
      },
      {
        "path": "featuredArticle",
        "uid": "api::article.article",
        "kind": "single"
      },
      {
        "path": "category",
        "uid": "api::category.category",
        "kind": "single"
      }
    ],
    "media": [],
    "links": [
      "seeAllLink"
    ],
    "populate": {
      "articles": {
        "populate": "articleCard"
      },
      "featuredArticle": {
        "populate": "articleCard"
      },
      "category": {
        "populate": {
          "site": true
        }
      },
      "seeAllLink": true
    },
    "fields": {
      "presentation": {
        "options": [
          "standard",
          "technical",
          "accented"
        ]
      },
      "cardTreatment": {
        "options": [
          "standard",
          "technical",
          "accented"
        ]
      },
      "metadataTreatment": {
        "options": [
          "standard",
          "inline"
        ]
      },
      "featuredTreatment": {
        "options": [
          "standard",
          "stacked"
        ]
      },
      "source": {
        "options": [
          "manual",
          "latest",
          "category"
        ]
      },
      "layout": {
        "options": [
          "grid",
          "list",
          "carousel",
          "featured-stack"
        ]
      }
    },
    "required": [
      "presentation",
      "cardTreatment",
      "metadataTreatment",
      "featuredTreatment",
      "heading",
      "source",
      "layout"
    ]
  },
  "blocks.event-feed": {
    "label": "Event feed",
    "renderer": "eventFeed",
    "editor": "feed",
    "addable": false,
    "defaults": {
      "anchorId": "",
      "presentation": "standard",
      "rowTreatment": "standard",
      "eyebrow": "",
      "heading": "Events",
      "description": "",
      "layout": "tiles",
      "limit": 4,
      "events": [],
      "seeAllLink": null
    },
    "relations": [
      {
        "path": "events",
        "uid": "api::event.event",
        "kind": "many"
      }
    ],
    "media": [],
    "links": [
      "seeAllLink"
    ],
    "populate": {
      "events": {
        "populate": {
          "cover": true,
          "site": true
        }
      },
      "seeAllLink": true
    },
    "fields": {
      "presentation": {
        "options": [
          "standard",
          "technical",
          "accented"
        ]
      },
      "rowTreatment": {
        "options": [
          "standard",
          "accented"
        ]
      },
      "layout": {
        "options": [
          "list",
          "tiles"
        ]
      }
    },
    "required": [
      "presentation",
      "rowTreatment",
      "heading",
      "layout"
    ]
  },
  "blocks.people-feed": {
    "label": "People feed",
    "renderer": "peopleFeed",
    "editor": "feed",
    "addable": false,
    "defaults": {
      "anchorId": "",
      "presentation": "standard",
      "cardTreatment": "standard",
      "metricTreatment": "standard",
      "eyebrow": "",
      "heading": "People",
      "description": "",
      "layout": "cards",
      "limit": 6,
      "people": [],
      "showCoverage": false,
      "seeAllLink": null
    },
    "relations": [
      {
        "path": "people",
        "uid": "api::author.author",
        "kind": "many"
      }
    ],
    "media": [],
    "links": [
      "seeAllLink"
    ],
    "populate": {
      "people": {
        "populate": {
          "avatar": true,
          "site": true
        }
      },
      "seeAllLink": true
    },
    "fields": {
      "presentation": {
        "options": [
          "standard",
          "technical",
          "accented"
        ]
      },
      "cardTreatment": {
        "options": [
          "standard",
          "technical",
          "accented"
        ]
      },
      "metricTreatment": {
        "options": [
          "standard",
          "accented"
        ]
      },
      "layout": {
        "options": [
          "circles",
          "cards",
          "list",
          "meter"
        ]
      }
    },
    "required": [
      "presentation",
      "cardTreatment",
      "metricTreatment",
      "heading",
      "layout"
    ]
  },
  "blocks.image-banner": {
    "label": "Image banner",
    "renderer": "imageBanner",
    "editor": "imageBanner",
    "addable": true,
    "defaults": {
      "anchorId": "",
      "presentation": "standard",
      "patternTreatment": "none",
      "badgeTreatment": "inline",
      "eyebrow": "",
      "heading": "A new perspective",
      "description": "",
      "badgeLabel": "",
      "variant": "editorial",
      "width": "full-width",
      "overlay": "dark",
      "image": null,
      "link": null
    },
    "relations": [],
    "media": [
      {
        "path": "image",
        "required": true
      }
    ],
    "links": [
      "link"
    ],
    "populate": {
      "image": true,
      "link": true
    },
    "fields": {
      "presentation": {
        "options": [
          "standard",
          "technical",
          "accented"
        ]
      },
      "patternTreatment": {
        "options": [
          "none",
          "grid",
          "rings"
        ]
      },
      "badgeTreatment": {
        "options": [
          "inline",
          "floating",
          "inline-floating"
        ]
      },
      "variant": {
        "options": [
          "editorial",
          "report",
          "field-guide"
        ]
      },
      "width": {
        "options": [
          "full-width",
          "inset"
        ]
      },
      "overlay": {
        "options": [
          "dark",
          "light"
        ]
      }
    },
    "required": [
      "presentation",
      "patternTreatment",
      "badgeTreatment",
      "heading",
      "variant",
      "width"
    ]
  },
  "blocks.faq-section": {
    "label": "FAQ section",
    "renderer": "faq",
    "editor": "faq",
    "addable": true,
    "defaults": {
      "anchorId": "",
      "presentation": "standard",
      "questionTreatment": "standard",
      "indicatorTreatment": "plain",
      "eyebrow": "",
      "heading": "Frequently asked questions",
      "description": "",
      "items": [
        {
          "question": "",
          "answer": ""
        }
      ]
    },
    "relations": [],
    "media": [],
    "links": [],
    "populate": {
      "items": true
    },
    "fields": {
      "presentation": {
        "options": [
          "standard",
          "technical",
          "accented"
        ]
      },
      "questionTreatment": {
        "options": [
          "standard",
          "accented"
        ]
      },
      "indicatorTreatment": {
        "options": [
          "plain",
          "filled"
        ]
      }
    },
    "required": [
      "presentation",
      "questionTreatment",
      "indicatorTreatment",
      "heading",
      "items.*.question",
      "items.*.answer"
    ]
  },
  "blocks.newsletter-cta": {
    "label": "Newsletter CTA",
    "renderer": "newsletter",
    "editor": "newsletter",
    "addable": true,
    "defaults": {
      "anchorId": "",
      "presentation": "standard",
      "layout": "full-width",
      "formTreatment": "standard",
      "quoteTreatment": "standard",
      "eyebrow": "",
      "heading": "Stay in the loop",
      "description": "",
      "emailPlaceholder": "your@email.com",
      "buttonLabel": "Subscribe",
      "privacyText": "",
      "successMessage": "Thanks for subscribing.",
      "quote": null
    },
    "relations": [],
    "media": [],
    "links": [],
    "populate": {
      "quote": true
    },
    "fields": {
      "layout": {
        "options": [
          "split",
          "centered",
          "full-width"
        ]
      },
      "presentation": {
        "options": [
          "standard",
          "technical",
          "accented"
        ]
      },
      "formTreatment": {
        "options": [
          "standard",
          "technical",
          "accented"
        ]
      },
      "quoteTreatment": {
        "options": [
          "standard",
          "editorial"
        ]
      }
    },
    "required": [
      "layout",
      "presentation",
      "formTreatment",
      "quoteTreatment",
      "heading"
    ]
  }
} as const;

export default registry;
