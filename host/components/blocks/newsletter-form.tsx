"use client";

import { FormEvent, useState } from "react";
import type { NewsletterSection } from "@/lib/cms/types";

export function NewsletterForm({ section }: { section: NewsletterSection }) {
  const [submitted, setSubmitted] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

  return (
    <section id={section.anchorId ?? "subscribe"} className="newsletter-section">
      <div className="newsletter-grid">
        <div className="newsletter-copy">
          {section.eyebrow ? <p className="eyebrow">{section.eyebrow}</p> : null}
          <h2>{section.heading}</h2>
          {section.description ? <p>{section.description}</p> : null}
          <form onSubmit={submit} className="newsletter-form">
            <label className="sr-only" htmlFor="newsletter-email">Email address</label>
            <input id="newsletter-email" type="email" required placeholder={section.emailPlaceholder ?? "your@email.com"} />
            <button type="submit">{submitted ? "You’re on the list" : section.buttonLabel ?? "Subscribe"}</button>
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
