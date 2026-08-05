import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { renderPageSection } from "@/components/blocks/registry";
import { SiteNav } from "@/components/site/site-nav";
import { SitePage } from "@/components/site/site-page";
import { resolveTheme } from "@/lib/theme/resolve";
import type { CmsSite, DeliveryData, PageSection } from "@/lib/cms/types";

const theme = resolveTheme({
  backgroundColor: "#102018",
  surfaceColor: "#20352A",
  surfaceAltColor: "#2B4435",
  textColor: "#F4F8F3",
  mutedTextColor: "#B7C8BC",
  borderColor: "#63816E",
  primaryColor: "#D4FF4F",
  accentColor: "#FF785E",
  secondaryColor: "#B6E3CB",
  headingFont: "outfit",
  bodyFont: "inter",
  labelFont: "dm-mono",
  radiusStyle: "sharp",
});

const context = {
  theme,
  presentation: "standard" as const,
  blockIndex: 0,
  locale: "en" as const,
};

const article = {
  title: "A useful story",
  description: "A short description for renderer coverage.",
  slug: "useful-story",
  displayDate: "2026-07-01",
  contentType: "story",
  readTime: 5,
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

function markup(section: PageSection) {
  return renderToStaticMarkup(renderPageSection(section, context));
}

function siteWithNavigation(overrides: Partial<NonNullable<CmsSite["navigation"]>> = {}): CmsSite {
  return {
    name: "Propagation site",
    slug: "propagation-site",
    navigation: {
      variant: "standard",
      presentation: "standard",
      brandMark: "plain",
      accentRule: false,
      linksAlignment: "center",
      links: [],
      ...overrides,
    },
  };
}

describe("CMS presentation propagation", () => {
  it.each(["standard", "technical", "accented"] as const)("passes hero presentation %s into rendered look", (presentation) => {
    const output = markup({
      __component: "blocks.hero",
      presentation,
      heading: "A useful hero",
      headingTreatment: "accented",
      headingAccentWord: "useful",
      imageTreatment: "outlined",
      controlsTreatment: "framed",
      slides: [
        { tag: "Story", title: "A useful story", description: "Description" },
        { tag: "Story", title: "Another story", description: "Description" },
      ],
    });

    expect(output).toContain(`hero-presentation-${presentation}`);
    expect(output).toContain("hero-heading-accented");
    expect(output).toContain("hero-image-outlined");
    expect(output).toContain("hero-controls-framed");
  });

  it("resolves hero article CTAs from the populated relation", () => {
    const output = markup({
      __component: "blocks.hero",
      variant: "split",
      heading: "A useful hero",
      slides: [{
        tag: "Story",
        title: "A linked story",
        description: "Description",
        article: { ...article },
        cta: { label: "Read the story", href: "/articles/:slug" },
      }],
    });

    expect(output).toContain('href="/articles/useful-story"');
    expect(output).not.toContain('href="#"');
  });

  it("sizes viewport heroes below the fixed navigation", () => {
    const css = readFileSync(path.join(process.cwd(), "components", "blocks", "hero", "hero.module.css"), "utf8");

    expect(css).toContain("height: calc(var(--site-viewport-height, 100svh) - var(--site-nav-offset, 73px));");
    expect(css).toContain("height: calc(var(--site-viewport-height, 100svh) - var(--site-nav-offset-mobile, 68px));");
    expect(css).toContain("min-height: min(580px, calc(var(--site-viewport-height, 100svh) - var(--site-nav-offset, 73px)));");
    expect(css).toContain("padding: 96px 0 12px;");
    expect(css).toContain("@media (min-width: 901px) and (max-height: 820px)");
    expect(css).toMatch(/\.split \.cta\s*\{[\s\S]*min-height:\s*44px;[\s\S]*padding:\s*12px 24px;/);
  });

  it.each([
    ["standard", "standard", "standard", "standard"],
    ["technical", "technical", "inline", "stacked"],
    ["accented", "accented", "inline", "stacked"],
  ] as const)("passes article feed decisions %s", (presentation, cardTreatment, metadataTreatment, featuredTreatment) => {
    const output = markup({
      __component: "blocks.article-feed",
      presentation,
      cardTreatment,
      metadataTreatment,
      featuredTreatment,
      layout: "featured-stack",
      heading: "Stories",
      articles: [article],
      featuredArticle: article,
      showCover: true,
    });

    expect(output).toContain(`article-feed-presentation-${presentation}`);
    expect(output).toContain(`article-feed-metadata-${metadataTreatment}`);
    expect(output).toContain(`article-feed-featured-${featuredTreatment}`);
  });

  it("honors article descriptions and featured read time in every card treatment", () => {
    const hidden = markup({
      __component: "blocks.article-feed",
      layout: "grid",
      heading: "Stories",
      articles: [article],
      showDescription: false,
    });
    const shown = markup({
      __component: "blocks.article-feed",
      layout: "featured-stack",
      heading: "Stories",
      articles: [article],
      featuredArticle: article,
      showDescription: true,
      showFeaturedReadTime: true,
    });

    expect(hidden).not.toContain("A short description for renderer coverage.");
    expect(shown).toContain("A short description for renderer coverage.");
    expect(shown).toContain("5 min read");
  });

  it("keeps technical list numbering and media contained for RTL content", () => {
    const output = renderToStaticMarkup(
      renderPageSection({
        __component: "blocks.article-feed",
        presentation: "technical",
        cardTreatment: "technical",
        metadataTreatment: "inline",
        layout: "list",
        heading: "قصص",
        articles: [{
          ...article,
          title: "عنوان عربي طويل للتأكد من أن الترقيم لا يتداخل مع النص",
          cover: { url: "/story.jpg", alternativeText: "" },
        }],
        showCategory: true,
        showDescription: true,
        showCover: true,
      }, { ...context, locale: "ar" }),
    );
    const css = readFileSync(path.join(process.cwd(), "components", "blocks", "article-feed", "article-feed.module.css"), "utf8");

    expect(output).toContain("article-list-has-cover");
    expect(output).toContain("article-list-category-inline");
    expect(output).toContain("article-list-number");
    expect(output).toContain("article-list-thumb");
    expect(css).toMatch(/\.root\s*\{[\s\S]*--article-list-number-width/);
    expect(css).toMatch(/\.root :global\(\.article-list-thumb\)\s*\{[\s\S]*position:\s*relative;[\s\S]*overflow:\s*hidden;/);
    expect(css).toContain("unicode-bidi: isolate;");
  });

  it.each(["standard", "technical", "accented"] as const)("passes event feed presentation %s", (presentation) => {
    const output = markup({
      __component: "blocks.event-feed",
      presentation,
      rowTreatment: "standard",
      layout: "list",
      heading: "Events",
      events: [event],
    });

    expect(output).toContain(`event-section-presentation-${presentation}`);
    expect(output).toContain("event-row-treatment-standard");
  });

  it("renders populated event covers inside the event card", () => {
    const output = markup({
      __component: "blocks.event-feed",
      layout: "tiles",
      heading: "Events",
      events: [{ ...event, cover: { url: "/event.jpg", alternativeText: "" } }],
    });

    expect(output).toContain("event-cover");
    expect(output).toContain("event-details-copy");
  });

  it.each(["standard", "technical", "accented"] as const)("passes people feed presentation %s", (presentation) => {
    const output = markup({
      __component: "blocks.people-feed",
      presentation,
      cardTreatment: presentation,
      metricTreatment: "accented",
      layout: "cards",
      heading: "People",
      people: [person],
      showCoverage: true,
    });

    expect(output).toContain(`people-section-${presentation}`);
    expect(output).toContain(`people-card-treatment-${presentation}`);
    expect(output).toContain("people-metric-treatment-accented");
  });

  it.each(["standard", "technical", "accented"] as const)("passes image banner presentation %s", (presentation) => {
    const output = markup({
      __component: "blocks.image-banner",
      presentation,
      patternTreatment: "rings",
      badgeTreatment: "inline-floating",
      variant: "editorial",
      width: "inset",
      overlay: "light",
      heading: "A banner",
      badgeLabel: "Read",
    });

    expect(output).toContain(`image-banner-presentation-${presentation}`);
    expect(output).toContain("image-banner-pattern-rings");
    expect(output).toContain("image-banner-badge-inline-floating");
    expect(output).toContain("image-banner-inset");
    expect(output).toContain("image-banner-light");
  });

  it("keeps image banner CTA spacing shared across locales and presentations", () => {
    const css = readFileSync(path.join(process.cwd(), "components", "blocks", "image-banner", "image-banner.module.css"), "utf8");

    expect(css).toMatch(/\.link\s*\{[\s\S]*display:\s*inline-flex;[\s\S]*padding:\s*18px 28px;/);
    expect(css).toContain("margin-inline-start: .55em;");
    expect(css).toContain(".presentationAccented .link");
  });

  it("passes FAQ and newsletter treatment decisions", () => {
    const faq = markup({
      __component: "blocks.faq-section",
      presentation: "technical",
      questionTreatment: "accented",
      indicatorTreatment: "filled",
      heading: "Questions",
      items: [{ question: "Why?", answer: "Because." }],
    });
    const newsletter = markup({
      __component: "blocks.newsletter-cta",
      presentation: "technical",
      formTreatment: "accented",
      quoteTreatment: "editorial",
      layout: "centered",
      heading: "Subscribe",
      quote: { title: "Editorial note", body: "A useful quote", attribution: "A. Writer", role: "Editor" },
    });

    expect(faq).toContain("faq-section-technical");
    expect(faq).toContain("faq-question-accented");
    expect(faq).toContain("faq-indicator-filled");
    expect(newsletter).toContain("newsletter-section-centered");
    expect(newsletter).toContain("newsletter-section-presentation-technical");
    expect(newsletter).toContain("newsletter-form-accented");
    expect(newsletter).toContain("newsletter-quote-editorial");
    expect(newsletter).toContain("Editorial note");
    expect(newsletter).toContain("A. Writer");
    expect(newsletter).toContain("Editor");
  });

  it("keeps mixed presentations and local treatments independent", () => {
    const hero = markup({
      __component: "blocks.hero",
      presentation: "technical",
      variant: "orbit",
      headingTreatment: "accented",
      heading: "A hero",
      slides: [{ tag: "Story", title: "A hero story", description: "Description" }],
    });
    const articleFeed = markup({
      __component: "blocks.article-feed",
      presentation: "technical",
      cardTreatment: "accented",
      layout: "grid",
      heading: "Stories",
      articles: [article],
    });
    const peopleFeed = markup({
      __component: "blocks.people-feed",
      presentation: "accented",
      cardTreatment: "technical",
      layout: "cards",
      heading: "People",
      people: [person],
    });
    const eventFeed = markup({
      __component: "blocks.event-feed",
      presentation: "technical",
      rowTreatment: "accented",
      layout: "list",
      heading: "Events",
      events: [event],
    });
    const newsletter = markup({
      __component: "blocks.newsletter-cta",
      presentation: "accented",
      formTreatment: "technical",
      layout: "centered",
      heading: "Subscribe",
    });

    expect(hero).toContain("hero-presentation-technical");
    expect(hero).toContain("hero-variant-orbit");
    expect(hero).toContain("hero-heading-accented");
    expect(articleFeed).toContain("article-feed-presentation-technical");
    expect(articleFeed).toContain("article-card-treatment-accented");
    expect(articleFeed).not.toContain("article-feed-presentation-accented");
    expect(peopleFeed).toContain("people-section-accented");
    expect(peopleFeed).toContain("people-card-treatment-technical");
    expect(eventFeed).toContain("event-section-presentation-technical");
    expect(eventFeed).toContain("event-row-treatment-accented");
    expect(newsletter).toContain("newsletter-section-presentation-accented");
    expect(newsletter).toContain("newsletter-form-treatment-technical");
  });

  it("keeps standard local treatment tokens independent from presentation tokens", () => {
    const peopleCss = readFileSync(path.join(process.cwd(), "components", "blocks", "people-feed", "people-feed.module.css"), "utf8");
    const newsletterCss = readFileSync(path.join(process.cwd(), "components", "blocks", "newsletter-cta", "newsletter-cta.module.css"), "utf8");

    expect(peopleCss).toMatch(/\.cardTreatmentStandard\s*\{[\s\S]*?--people-card-heading: var\(--site-bg\);/);
    expect(peopleCss).toMatch(/\.cardTreatmentTechnical\s*\{[\s\S]*?--people-card-heading: var\(--site-text\);/);
    expect(peopleCss).not.toMatch(/\.presentationTechnical\s*\{[^}]*--people-card-/);
    expect(peopleCss).toContain(".cardTreatmentStandard .card h3");
    expect(peopleCss).not.toContain(".cardTreatmentTechnical .grid.cards {");
    expect(peopleCss).not.toContain(".cardTreatmentAccented .grid.meter {");
    expect(newsletterCss).toMatch(/\.formTreatmentStandard\s*\{[\s\S]*?--newsletter-form-text: var\(--site-bg\);/);
    expect(newsletterCss).toMatch(/\.formTreatmentTechnical\s*\{[\s\S]*?--newsletter-form-text: var\(--site-text\);/);
    expect(newsletterCss).not.toMatch(/\.presentationTechnical \.copy\s*\{[^}]*--newsletter-form-/);
    expect(newsletterCss).not.toMatch(/\.presentationAccented \.copy\s*\{[^}]*--newsletter-form-/);
    expect(newsletterCss).toContain(".formTreatmentStandard .form input");
  });

  it.each([
    ["standard", "standard", "plain", "center", false],
    ["pill", "accented", "accent-dots", "left", true],
    ["compact", "technical", "plain", "right", false],
  ] as const)("passes site navigation decisions %s", (variant, presentation, brandMark, alignment, accentRule) => {
    const output = renderToStaticMarkup(
      createElement(SiteNav, {
        site: siteWithNavigation({ variant, presentation, brandMark, linksAlignment: alignment, accentRule, primaryAction: { label: "Join", href: "#join", variant: "primary" } }),
      }),
    );

    expect(output).toContain(`site-nav-variant-${variant}`);
    expect(output).toContain(`site-nav-presentation-${presentation}`);
    expect(output).toContain(`site-nav-brand-mark-${brandMark}`);
    expect(output).toContain(`site-menu-links-${alignment}`);
    expect(output).toContain(`site-nav-accent-rule-${accentRule ? "on" : "off"}`);
    expect(output).toContain("site-link-primary");
  });

  it("keeps generic primary-link styling from erasing navigation action labels", () => {
    const css = readFileSync(path.join(process.cwd(), "components", "site", "site-page.module.css"), "utf8");

    expect(css).toContain(".site-link:not(.nav-action-primary):not(.hero-primary-cta):not(.banner-link)");
    expect(css).toContain(".site-link-primary:not(.nav-action-primary):not(.hero-primary-cta):not(.banner-link)");
  });

  it.each([
    ["standard", "plain", "intro"],
    ["technical", "plain", "bottom"],
    ["accented", "accent-dot", "bottom"],
  ] as const)("passes site footer decisions %s", (presentation, brandMark, notePlacement) => {
    const data: DeliveryData = {
      locale: "en",
      site: {
        ...siteWithNavigation(),
        brandTheme: theme,
        footer: {
          presentation,
          brandMark,
          notePlacement,
          description: "A description",
          note: "A note",
          columns: [
            { heading: "Explore", links: [{ label: "About", href: "/about" }] },
            { heading: "Connect", links: [{ label: "Contact", href: "/contact" }] },
            { heading: "Legal", links: [{ label: "Terms", href: "/terms" }] },
          ],
          legalLinks: [],
        },
      },
      page: { title: "Home", path: "/", sections: [] },
    };
    const output = renderToStaticMarkup(createElement(SitePage, { data }));

    expect(output).toContain(`site-footer-presentation-${presentation}`);
    expect(output).toContain(`site-footer-brand-mark-${brandMark}`);
    expect(output).toContain(`site-footer-note-${notePlacement}`);
    expect(output).toContain("--site-bg:#102018");
    expect(output).toContain("--site-footer-column-count:3");
    expect(output).toContain('data-navigation-presentation="standard"');
  });

  it("keeps navigation spacing owned by the CMS variant/presentation selectors", () => {
    const css = readFileSync(path.join(process.cwd(), "components", "site", "site-page.module.css"), "utf8");

    expect(css).toContain(".root[data-navigation-presentation=\"technical\"]");
    expect(css).toContain(".root[data-navigation-variant=\"compact\"]");
    expect(css).toContain(".root[data-navigation-variant=\"pill\"]");
    expect(css).toContain("--site-nav-offset-mobile: 82px;");
  });

  it("sizes footer columns from the repeatable CMS collection", () => {
    const css = readFileSync(path.join(process.cwd(), "components", "site", "site-footer.module.css"), "utf8");

    expect(css).toContain("repeat(var(--site-footer-column-count), minmax(0, 1fr))");
    expect(css).toContain('.root[data-footer-columns="false"] .main');
  });

  it("keeps technical presentation rules material for every renderer that previously had no technical treatment", () => {
    const root = path.join(process.cwd(), "components", "blocks");
    for (const file of [
      "hero/hero.module.css",
      "event-feed/event-feed.module.css",
      "faq-section/faq-section.module.css",
    ]) {
      const css = readFileSync(path.join(root, file), "utf8");
      expect(css).toMatch(/\.presentationTechnical[\s\S]{0,1200}(?:background|color|padding|border|font|opacity)/);
    }
  });
});
