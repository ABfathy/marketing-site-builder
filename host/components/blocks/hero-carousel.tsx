"use client";

import Image from "next/image";
import { useState } from "react";
import type { HeroSection } from "@/lib/cms/types";
import { SiteLink } from "../site/site-link";
import styles from "./hero/hero.module.css";

export function HeroCarousel({ section }: { section: HeroSection }) {
  const slides = section.slides ?? [];
  const [active, setActive] = useState(0);
  const slide = slides[active];

  if (!slide) return null;

  return (
    <section id={section.anchorId ?? "top"} className={`${styles.root} ${styles.fullBleed} hero`} aria-label={section.heading ?? "Featured stories"}>
      <div className={`${styles.image} hero-image`}>
        {slide.image?.url ? (
          <Image
            src={slide.image.url}
            alt={slide.image.alternativeText ?? slide.title}
            fill
            priority
            unoptimized={process.env.NODE_ENV !== "production"}
            sizes="100vw"
            className={`${styles.imageElement} hero-image-element`}
          />
        ) : (
          <div className="image-placeholder image-placeholder-dark" />
        )}
      </div>
      <div className={`${styles.shade} hero-shade`} />
      <div className={`${styles.content} hero-content`}>
        <div className={`${styles.copy} hero-copy`}>
          <p className="eyebrow eyebrow-light">{slide.tag}</p>
          <h1>{slide.title}</h1>
          <p className={`${styles.description} hero-description`}>{slide.description}</p>
          <SiteLink link={slide.cta} className={`${styles.cta} hero-cta`} />
        </div>
      </div>
      <div className={`${styles.controls} hero-controls`}>
        <button type="button" className={`${styles.arrow} hero-arrow`} onClick={() => setActive((active - 1 + slides.length) % slides.length)} aria-label="Previous slide">←</button>
        <div className={`${styles.progress} hero-progress`} aria-label="Featured story navigation">
          {slides.map((item, index) => (
            <button
              key={`${item.title}-${index}`}
              type="button"
              className={`${styles.dot} ${index === active ? styles.dotActive : ""} hero-dot ${index === active ? "is-active" : ""}`}
              onClick={() => setActive(index)}
              aria-label={`Show ${item.title}`}
              aria-current={index === active ? "true" : undefined}
            />
          ))}
        </div>
        <button type="button" className={`${styles.arrow} hero-arrow`} onClick={() => setActive((active + 1) % slides.length)} aria-label="Next slide">→</button>
      </div>
    </section>
  );
}
