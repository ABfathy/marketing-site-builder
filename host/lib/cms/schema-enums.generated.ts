const schemaEnums = {
  "blocks.article-feed": {
    "presentation": [
      "standard",
      "technical",
      "accented"
    ],
    "cardTreatment": [
      "standard",
      "technical",
      "accented"
    ],
    "metadataTreatment": [
      "standard",
      "inline"
    ],
    "featuredTreatment": [
      "standard",
      "stacked"
    ],
    "source": [
      "manual",
      "latest",
      "category"
    ],
    "layout": [
      "grid",
      "list",
      "carousel",
      "featured-stack"
    ]
  },
  "blocks.event-feed": {
    "presentation": [
      "standard",
      "technical",
      "accented"
    ],
    "rowTreatment": [
      "standard",
      "accented"
    ],
    "layout": [
      "list",
      "tiles"
    ]
  },
  "blocks.faq-section": {
    "presentation": [
      "standard",
      "technical",
      "accented"
    ],
    "questionTreatment": [
      "standard",
      "accented"
    ],
    "indicatorTreatment": [
      "plain",
      "filled"
    ]
  },
  "blocks.hero": {
    "presentation": [
      "standard",
      "technical",
      "accented"
    ],
    "headingTreatment": [
      "standard",
      "accented"
    ],
    "imageTreatment": [
      "standard",
      "outlined"
    ],
    "controlsTreatment": [
      "standard",
      "framed"
    ],
    "variant": [
      "full-bleed",
      "split",
      "orbit"
    ]
  },
  "blocks.image-banner": {
    "presentation": [
      "standard",
      "technical",
      "accented"
    ],
    "patternTreatment": [
      "none",
      "grid",
      "rings"
    ],
    "badgeTreatment": [
      "inline",
      "floating",
      "inline-floating"
    ],
    "variant": [
      "editorial",
      "report",
      "field-guide"
    ],
    "width": [
      "full-width",
      "inset"
    ],
    "overlay": [
      "dark",
      "light"
    ]
  },
  "blocks.newsletter-cta": {
    "layout": [
      "split",
      "centered",
      "full-width"
    ],
    "presentation": [
      "standard",
      "technical",
      "accented"
    ],
    "formTreatment": [
      "standard",
      "technical",
      "accented"
    ],
    "quoteTreatment": [
      "standard",
      "editorial"
    ]
  },
  "blocks.people-feed": {
    "presentation": [
      "standard",
      "technical",
      "accented"
    ],
    "cardTreatment": [
      "standard",
      "technical",
      "accented"
    ],
    "metricTreatment": [
      "standard",
      "accented"
    ],
    "layout": [
      "circles",
      "cards",
      "list",
      "meter"
    ]
  },
  "layout.footer": {
    "presentation": [
      "standard",
      "technical",
      "accented"
    ],
    "brandMark": [
      "plain",
      "accent-dot"
    ],
    "notePlacement": [
      "intro",
      "bottom"
    ]
  },
  "layout.header": {
    "variant": [
      "standard",
      "pill",
      "compact"
    ],
    "presentation": [
      "standard",
      "technical",
      "accented"
    ],
    "brandMark": [
      "plain",
      "accent-dots"
    ],
    "linksAlignment": [
      "left",
      "center",
      "right"
    ]
  },
  "shared.brand-theme": {
    "headingFont": [
      "playfair-display",
      "dm-sans",
      "outfit",
      "inter",
      "syne",
      "manrope",
      "system"
    ],
    "bodyFont": [
      "playfair-display",
      "dm-sans",
      "outfit",
      "inter",
      "syne",
      "manrope",
      "system"
    ],
    "labelFont": [
      "dm-mono",
      "playfair-display",
      "dm-sans",
      "outfit",
      "inter",
      "syne",
      "manrope",
      "system"
    ],
    "radiusStyle": [
      "sharp",
      "soft",
      "pill"
    ]
  },
  "shared.link": {
    "variant": [
      "default",
      "primary",
      "secondary"
    ]
  },
  "api::article.article": {
    "contentType": [
      "story",
      "brief",
      "feature",
      "analysis",
      "report",
      "deep-dive",
      "field-note",
      "interview",
      "map",
      "toolkit",
      "dispatch"
    ]
  },
  "api::audit-event.audit-event": {
    "action": [
      "page.created",
      "page.updated",
      "page.published",
      "page.unpublished",
      "page.scheduled",
      "page.schedule_cancelled",
      "page.schedule_failed",
      "membership.invited",
      "membership.accepted",
      "membership.revoked",
      "membership.role_changed",
      "site.updated"
    ]
  },
  "api::edit-lock.edit-lock": {
    "resourceType": [
      "page",
      "site"
    ],
    "locale": [
      "en",
      "ar"
    ]
  },
  "api::event.event": {
    "registrationStatus": [
      "open",
      "sold-out",
      "closed",
      "cancelled"
    ]
  },
  "api::invitation.invitation": {
    "role": [
      "admin",
      "editor",
      "viewer"
    ],
    "status": [
      "pending",
      "sent",
      "accepted",
      "invalidated"
    ]
  },
  "api::membership.membership": {
    "role": [
      "owner",
      "admin",
      "editor",
      "viewer"
    ],
    "status": [
      "active",
      "revoked"
    ]
  },
  "api::outbox.outbox-job": {
    "kind": [
      "audit",
      "invitation_email",
      "host_revalidation"
    ],
    "status": [
      "pending",
      "processing",
      "succeeded",
      "failed"
    ]
  },
  "api::page.page": {
    "pageType": [
      "home",
      "landing",
      "listing",
      "about",
      "contact"
    ]
  },
  "api::scheduled-publication.scheduled-publication": {
    "locale": [
      "en",
      "ar"
    ],
    "status": [
      "scheduled",
      "processing",
      "published",
      "cancelled",
      "failed"
    ]
  }
} as const;

export default schemaEnums;
