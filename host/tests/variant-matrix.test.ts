import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { renderPageSection } from "@/components/blocks/registry";
import { resolveTheme } from "@/lib/theme/resolve";
import type { PageSection } from "@/lib/cms/types";

const article = {
  title: "A useful story",
  description: "A short description for renderer coverage.",
  slug: "useful-story",
  displayDate: "2026-07-01",
  contentType: "story",
  readTime: 5,
  signalScore: 82,
};

const event = {
  title: "A useful event",
  description: "A short event description.",
  eventType: "Talk",
  startAt: "2026-08-01T10:00:00.000Z",
  timeLabel: "10:00",
  location: "Cairo",
  registrationStatus: "open" as const,
};

const person = {
  name: "A Useful Person",
  role: "Researcher",
  focus: "Research",
  coverage: 82,
};

const context = {
  theme: resolveTheme(),
  presentation: "standard" as const,
  blockIndex: 0,
  locale: "en" as const,
  siteRootPath: "/site",
};

const cases: Array<{ name: string; section: PageSection; marker: string }> = [
  ...(["full-bleed", "split", "orbit"] as const).map((variant) => ({
    name: `hero ${variant}`,
    section: { __component: "blocks.hero" as const, variant, heading: "A hero", slides: [{ tag: "Story", title: "A hero story", description: "Description" }] },
    marker: `hero-variant-${variant}`,
  })),
  ...(["grid", "list", "carousel", "featured-stack"] as const).map((layout) => ({
    name: `article feed ${layout}`,
    section: { __component: "blocks.article-feed" as const, layout, heading: "Stories", articles: [article], featuredArticle: article, showCover: true },
    marker: `article-feed-${layout}`,
  })),
  ...(["list", "tiles"] as const).map((layout) => ({
    name: `event feed ${layout}`,
    section: { __component: "blocks.event-feed" as const, layout, heading: "Events", events: [event] },
    marker: `event-section-${layout}`,
  })),
  ...(["circles", "cards", "list", "meter"] as const).map((layout) => ({
    name: `people feed ${layout}`,
    section: { __component: "blocks.people-feed" as const, layout, heading: "People", people: [person], showCoverage: true },
    marker: `people-grid-${layout}`,
  })),
  ...(["editorial", "report", "field-guide"] as const).map((variant) => ({
    name: `image banner ${variant}`,
    section: { __component: "blocks.image-banner" as const, variant, heading: "A banner", badgeLabel: "Read", badgeTreatment: "inline-floating" as const },
    marker: `image-banner-${variant}`,
  })),
  ...(["split", "centered", "full-width"] as const).map((layout) => ({
    name: `newsletter ${layout}`,
    section: { __component: "blocks.newsletter-cta" as const, layout, heading: "Subscribe", quote: { body: "A useful quote" } },
    marker: `newsletter-section-${layout}`,
  })),
  {
    name: "FAQ neutral controls",
    section: { __component: "blocks.faq-section", heading: "Questions", items: [{ question: "Why?", answer: "Because." }], questionTreatment: "accented", indicatorTreatment: "filled" },
    marker: "faq-indicator-filled",
  },
];

describe("shared renderer variant matrix", () => {
  it.each(cases)("renders $name without a site-specific branch", ({ section, marker }) => {
    const element = renderPageSection(section, context);
    const markup = renderToStaticMarkup(element);
    expect(markup).toContain(marker);
    expect(markup).not.toMatch(/(?:atelier|meridian|signal)/i);
  });
});
