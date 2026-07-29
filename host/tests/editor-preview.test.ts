import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NewsletterRenderer } from "@/components/blocks/newsletter-cta";
import { resolveTheme } from "@/lib/theme/resolve";
import type { NewsletterSection } from "@/lib/cms/types";

const section: NewsletterSection = {
  __component: "blocks.newsletter-cta",
  heading: "Stay in the loop",
  description: "A short editor preview.",
  buttonLabel: "Subscribe",
};

const context = {
  theme: resolveTheme(),
  presentation: "standard" as const,
  blockIndex: 3,
  locale: "en" as const,
};

describe("editor preview safety", () => {
  it("keeps the public newsletter CTA as a real form", () => {
    const output = renderToStaticMarkup(createElement(NewsletterRenderer, { section, context }));

    expect(output).toContain("<form");
    expect(output).toContain('type="submit"');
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
});
