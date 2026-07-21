"use client";

import { useState } from "react";
import type { NewsletterSection } from "@/lib/cms/types";
import type { BlockRenderProps } from "../types";

export function NewsletterRenderer({ section, context }: { section: NewsletterSection; context: BlockRenderProps["context"] }) {
  const [submitted, setSubmitted] = useState(false);
  return (
    <section id={section.anchorId ?? "subscribe"} className={`block-newsletter-cta newsletter-section newsletter-section-${section.layout ?? "full-width"} newsletter-section-${context.designKey}`}>
      <div className="newsletter-grid">
        <div className="newsletter-copy">
          {section.eyebrow ? <p className="eyebrow">{section.eyebrow}</p> : null}
          <h2>{section.heading}</h2>
          {section.description ? <p>{section.description}</p> : null}
          <form onSubmit={(event) => { event.preventDefault(); setSubmitted(true); }} className="newsletter-form">
            <label className="sr-only" htmlFor={`newsletter-email-${context.blockIndex}`}>Email address</label>
            <input id={`newsletter-email-${context.blockIndex}`} type="email" required placeholder={section.emailPlaceholder ?? "your@email.com"} />
            <button type="submit">{submitted ? section.successMessage ?? "You’re on the list" : section.buttonLabel ?? "Subscribe"}</button>
          </form>
          <p className="newsletter-note">{section.privacyText ?? "No noise. Unsubscribe anytime."}</p>
        </div>
        {section.quote?.body ? (
          <figure className="newsletter-quote">
            <blockquote>“{section.quote.body}”</blockquote>
            {section.quote.attribution ? <figcaption>— {section.quote.attribution}</figcaption> : null}
          </figure>
        ) : null}
      </div>
    </section>
  );
}

export function NewsletterBlock(props: BlockRenderProps) {
  if (props.section.__component !== "blocks.newsletter-cta") return null;
  return <NewsletterRenderer section={props.section} context={props.context} />;
}
