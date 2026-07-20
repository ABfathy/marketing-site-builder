"use client";

import { useState } from "react";
import type { FaqSection } from "@/lib/cms/types";

export function FaqAccordion({ section }: { section: FaqSection }) {
  const [active, setActive] = useState<number | null>(null);

  return (
    <section id={section.anchorId ?? undefined} className="content-section faq-section page-width">
      <div className="faq-layout">
        <div className="faq-intro">
          {section.eyebrow ? <p className="eyebrow">{section.eyebrow}</p> : null}
          <h2>{section.heading}</h2>
          {section.description ? <p className="section-description">{section.description}</p> : null}
        </div>
        <div className="faq-list">
          {section.items.map((item, index) => {
            const isOpen = active === index;
            return (
              <div className={`faq-item ${isOpen ? "is-open" : ""}`} key={item.question}>
                <button
                  className="faq-question"
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setActive(isOpen ? null : index)}
                >
                  <span>{item.question}</span>
                  <span className="faq-plus" aria-hidden="true">+</span>
                </button>
                {isOpen ? <p className="faq-answer">{item.answer}</p> : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
