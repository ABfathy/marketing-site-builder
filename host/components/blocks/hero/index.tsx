"use client";

import Image from "next/image";
import { useState } from "react";
import type { HeroSection } from "@/lib/cms/types";
import { SiteLink } from "../../site/site-link";
import type { BlockRenderProps } from "../types";
import type { BlockDesignContext } from "../shared";

function HeroSlide({ section, active, context }: { section: HeroSection; active: number; context: BlockDesignContext }) {
  const slide = section.slides[active];
  if (!slide) return null;
  const eyebrow = section.eyebrow ?? slide.tag;
  const title = section.heading ?? slide.title;
  const description = section.description ?? slide.description;

  return (
    <>
      <div className="hero-image">
        {slide.image?.url ? (
          <Image
            src={slide.image.url}
            alt={slide.image.alternativeText ?? title}
            fill
            priority
            unoptimized={process.env.NODE_ENV !== "production"}
            sizes="(max-width: 760px) 100vw, 70vw"
            className="hero-image-element"
          />
        ) : <div className="image-placeholder image-placeholder-dark" role="img" aria-label={title} />}
      </div>
      <div className="hero-shade" />
      <div className="hero-content">
        <div className="hero-copy">
          {eyebrow ? <p className="eyebrow eyebrow-light">{eyebrow}</p> : null}
          <h1>{title}</h1>
          {description ? <p className="hero-description">{description}</p> : null}
          <div className="hero-actions">
            <SiteLink link={section.primaryCta ?? slide.cta} className="hero-cta hero-primary-cta" />
            <SiteLink link={section.secondaryCta} className="hero-secondary-cta" />
          </div>
          {context.design === "signal" && slide.metric ? (
            <div className="hero-metric"><strong>{slide.metric}</strong><span>{slide.metricLabel}</span></div>
          ) : null}
        </div>
      </div>
    </>
  );
}

function HeroControls({ section, active, setActive }: { section: HeroSection; active: number; setActive: (value: number) => void }) {
  if (section.slides.length < 2) return null;
  return (
    <div className="hero-controls" aria-label="Featured story navigation">
      <button type="button" className="hero-arrow" onClick={() => setActive((active - 1 + section.slides.length) % section.slides.length)} aria-label="Previous slide">←</button>
      <div className="hero-progress">
        {section.slides.map((item, index) => (
          <button
            key={`${item.title}-${index}`}
            type="button"
            className={`hero-dot ${index === active ? "is-active" : ""}`}
            onClick={() => setActive(index)}
            aria-label={`Show ${item.title}`}
            aria-current={index === active ? "true" : undefined}
          />
        ))}
      </div>
      <button type="button" className="hero-arrow" onClick={() => setActive((active + 1) % section.slides.length)} aria-label="Next slide">→</button>
    </div>
  );
}

export function HeroRenderer({ section, context, design }: { section: HeroSection; context: BlockRenderProps["context"]; design: BlockDesignContext["design"] }) {
  const [active, setActive] = useState(0);
  const normalizedContext = { design, theme: context.theme };
  const variant = section.variant ?? "full-bleed";
  const classes = `block-hero hero hero-${design} hero-variant-${variant}`;

  if (!section.slides.length) return null;

  return (
    <section id={section.anchorId ?? "top"} className={classes} aria-label={section.heading ?? "Featured stories"}>
      <HeroSlide section={section} active={active} context={normalizedContext} />
      {design === "signal" && variant === "orbit" ? <div className="hero-orbit-ring hero-orbit-ring-one" aria-hidden="true" /> : null}
      {design === "signal" && variant === "orbit" ? <div className="hero-orbit-ring hero-orbit-ring-two" aria-hidden="true" /> : null}
      <HeroControls section={section} active={active} setActive={setActive} />
    </section>
  );
}

export function HeroBlock(props: BlockRenderProps) {
  if (props.section.__component !== "blocks.hero") return null;
  return <HeroRenderer section={props.section} context={props.context} design={props.context.designKey} />;
}
