"use client";

import { useState } from "react";
import type { FaqSection } from "@/lib/cms/types";
import styles from "./faq-section/faq-section.module.css";

export function FaqAccordion({ section }: { section: FaqSection }) {
  const [active, setActive] = useState<number | null>(null);

  return (
    <section id={section.anchorId ?? undefined} className={`${styles.root} content-section faq-section page-width`}>
      <div className={`${styles.layout} faq-layout`}>
        <div className={`${styles.intro} faq-intro`}>
          {section.eyebrow ? <p className="eyebrow">{section.eyebrow}</p> : null}
          <h2>{section.heading}</h2>
          {section.description ? <p className={`${styles.description} section-description`}>{section.description}</p> : null}
        </div>
        <div className={`${styles.list} faq-list`}>
          {section.items.map((item, index) => {
            const isOpen = active === index;
            const answerId = `faq-accordion-answer-${index}`;
            return (
              <div className={`${styles.item} ${isOpen ? styles.isOpen : ""} faq-item ${isOpen ? "is-open" : ""}`} key={item.question}>
                <button
                  className={`${styles.question} faq-question`}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={answerId}
                  onClick={() => setActive(isOpen ? null : index)}
                >
                  <span>{item.question}</span>
                  <span className={`${styles.plus} faq-plus`} aria-hidden="true">+</span>
                </button>
                <div id={answerId} className={`${styles.answer} faq-answer`} aria-hidden={!isOpen}><p>{item.answer}</p></div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
