import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NewsletterRenderer } from "@/components/blocks/newsletter-cta";
import { renderPageSection } from "@/components/blocks/registry";
import { resolveTheme } from "@/lib/theme/resolve";
import type { ArticleFeedSection, CmsArticle, CmsAuthor, NewsletterSection, PageSection, PeopleFeedSection } from "@/lib/cms/types";
import type { EditableSection } from "@/lib/dashboard/editor-validation";
import { mergePreviewSections, preserveResolvedRelations } from "@/lib/dashboard/editor-preview";

const section: NewsletterSection = {
  __component: "blocks.newsletter-cta",
  heading: "Stay in the loop",
  description: "A short editor preview.",
  buttonLabel: "Subscribe",
  successMessage: "Thanks for subscribing.",
};

const context = {
  theme: resolveTheme(),
  presentation: "standard" as const,
  blockIndex: 3,
  locale: "en" as const,
};

describe("editor preview safety", () => {
  it("keeps resolved feed relations visible while applying editor fields", () => {
    const article: CmsArticle = { documentId: "article-1", title: "A resolved story" };
    const person: CmsAuthor = { name: "A resolved person" };
    const editable = [{
      __component: "blocks.article-feed",
      anchorId: "stories",
      heading: "Edited stories",
      articles: [{ documentId: "article-1" } as CmsArticle],
    }, {
      __component: "blocks.people-feed",
      anchorId: "people",
      heading: "Edited people",
      people: [{ name: "person-1" } as CmsAuthor],
    }] as unknown as EditableSection[];
    const rendered: PageSection[] = [{
      __component: "blocks.article-feed",
      anchorId: "stories",
      heading: "Stories",
      articles: [article],
    }, {
      __component: "blocks.people-feed",
      anchorId: "people",
      heading: "People",
      people: [person],
    }];

    const [merged, mergedPeople] = mergePreviewSections(editable, rendered) as [ArticleFeedSection, PeopleFeedSection];

    expect(merged.heading).toBe("Edited stories");
    expect(merged.articles).toEqual([article]);
    expect(mergedPeople.heading).toBe("Edited people");
    expect(mergedPeople.people).toEqual([person]);

    const articleMarkup = renderToStaticMarkup(renderPageSection(merged, { ...context, blockIndex: 0 }));
    const peopleMarkup = renderToStaticMarkup(renderPageSection(mergedPeople, { ...context, blockIndex: 1 }));
    expect(articleMarkup).toContain("block-article-feed");
    expect(articleMarkup).toContain("A resolved story");
    expect(peopleMarkup).toContain("block-people-feed");
    expect(peopleMarkup).toContain("A resolved person");
  });

  it("preserves synthetic wildcard relations through the same preview path utility", () => {
    const editable = {
      items: [
        { author: { documentId: "author-1" }, futureLabel: "Keep me" },
        { author: null },
      ],
    };
    const rendered = {
      items: [
        { author: { documentId: "author-1", name: "Resolved first" } },
        { author: { id: 2, name: "Resolved second" } },
      ],
    };

    const merged = preserveResolvedRelations(
      { ...rendered, ...editable },
      editable,
      rendered,
      [{ path: "items.*.author", kind: "single" }],
    );

    expect(merged).toEqual({
      items: [
        { author: { documentId: "author-1", name: "Resolved first" }, futureLabel: "Keep me" },
        { author: { id: 2, name: "Resolved second" } },
      ],
    });
  });

  it("preserves populated relations whose fields are unknown to the editor", () => {
    const editable = {
      items: [{ country: { documentId: "country-1" }, futureLabel: "Keep me" }],
    };
    const rendered = {
      items: [{ country: { code: "EG", label: "Egypt" } }],
    };

    const merged = preserveResolvedRelations(
      { ...rendered, ...editable },
      editable,
      rendered,
      [{ path: "items.*.country", kind: "single" }],
    );

    expect(merged.items[0]).toEqual({
      country: { code: "EG", label: "Egypt" },
      futureLabel: "Keep me",
    });
  });

  it("preserves Hero slide relations through generated wildcard metadata", () => {
    const editable = [{
      __component: "blocks.hero",
      anchorId: "hero",
      slides: [{ title: "Edited title", article: { documentId: "article-1" }, futureLabel: "Keep me" }],
    }] as unknown as EditableSection[];
    const rendered: PageSection[] = [{
      __component: "blocks.hero",
      anchorId: "hero",
      slides: [{ tag: "Story", title: "Original title", description: "Description", article: { documentId: "article-1", title: "Resolved article" } }],
    }];

    const [merged] = mergePreviewSections(editable, rendered) as unknown as [{ slides: Array<{ title: string; article: CmsArticle; futureLabel: string }> }];

    expect(merged.slides[0]).toEqual({
      title: "Edited title",
      article: { documentId: "article-1", title: "Resolved article" },
      futureLabel: "Keep me",
    });
  });

  it("keeps the public newsletter CTA as a non-submitting demo form", () => {
    const output = renderToStaticMarkup(createElement(NewsletterRenderer, { section, context }));

    expect(output).toContain("<form");
    expect(output).toContain('type="submit"');
    expect(output).toContain("Demo only — no subscription is submitted.");
    expect(output).not.toContain("Thanks for subscribing.");
    expect(output).not.toContain("You’re on the list");
  });

  it("renders the editor newsletter CTA without a form or submit action", () => {
    const output = renderToStaticMarkup(createElement(NewsletterRenderer, { section, context: { ...context, editor: true } }));

    expect(output).not.toContain("<form");
    expect(output).toContain('aria-hidden="true"');
    expect(output).toContain('type="button"');
  });

  it("uses explicit selection controls instead of nested button-like regions", () => {
    const source = readFileSync(path.join(process.cwd(), "components", "dashboard", "editor", "editor-site-preview.tsx"), "utf8");

    expect(source).toContain("className={styles.selectButton}");
    expect(source).toContain('aria-hidden="true" inert');
    expect(source).not.toContain('role="button"');
    expect(source).not.toContain("onClickCapture");
    expect(source).not.toContain("nestedRegionFromTarget");
  });

  it("keeps editor shell responsive to the preview frame rather than the browser viewport", () => {
    const previewSource = readFileSync(path.join(process.cwd(), "components", "dashboard", "editor", "editor-site-preview.module.css"), "utf8");
    const navSource = readFileSync(path.join(process.cwd(), "components", "site", "site-nav.module.css"), "utf8");
    const footerSource = readFileSync(path.join(process.cwd(), "components", "site", "site-footer.module.css"), "utf8");

    expect(previewSource).toContain("container-type: inline-size;");
    expect(navSource).toContain(".preview.presentationAccented.variantPill");
    expect(navSource).toContain("@container (max-width: 640px)");
    expect(footerSource).toContain("@container (max-width: 640px)");
  });
});
