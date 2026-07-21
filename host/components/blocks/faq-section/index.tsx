"use client";

import { useState } from "react";
import type { FaqSection } from "@/lib/cms/types";
import { EmptyState } from "../shared";
import type { BlockRenderProps } from "../types";

export function FaqRenderer({ section, context }: { section: FaqSection; context: BlockRenderProps["context"] }) {
  const [active, setActive] = useState<number | null>(null);
  return (
    <section id={section.anchorId ?? undefined} className={`block-faq-section content-section faq-section faq-section-${context.designKey} page-width`}>
      <div className="faq-layout">
        <div className="faq-intro">
          {section.eyebrow ? <p className="eyebrow">{section.eyebrow}</p> : null}
          <h2>{section.heading}</h2>
          {section.description ? <p className="section-description">{section.description}</p> : null}
        </div>
        {!section.items.length ? <EmptyState label="No questions are available yet." /> : (
          <div className="faq-list">
            {section.items.map((item, index) => {
              const isOpen = active === index;
              return (
                <div className={`faq-item ${isOpen ? "is-open" : ""}`} key={item.question}>
                  <button className="faq-question" type="button" aria-expanded={isOpen} onClick={() => setActive(isOpen ? null : index)}>
                    <span>{item.question}</span><span className="faq-plus" aria-hidden="true">+</span>
                  </button>
                  {isOpen ? <p className="faq-answer">{item.answer}</p> : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export function FaqBlock(props: BlockRenderProps) {
  if (props.section.__component !== "blocks.faq-section") return null;
  return <FaqRenderer section={props.section} context={props.context} />;
}
