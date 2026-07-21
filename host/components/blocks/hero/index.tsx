"use client";

import Image from "next/image";
import { useState } from "react";
import type { HeroSection } from "@/lib/cms/types";
import { SiteLink } from "../../site/site-link";
import type { BlockRenderProps } from "../types";
import type { BlockDesignContext } from "../shared";

function HeroImage({ image, alt, className, sizes = "(max-width: 760px) 100vw, 50vw" }: { image: HeroSection["slides"][number]["image"]; alt: string; className: string; sizes?: string }) {
  if (!image?.url) return <div className={`image-placeholder image-placeholder-dark ${className}`} role="img" aria-label={alt} />;
  return <Image src={image.url} alt={image.alternativeText ?? alt} fill priority unoptimized={process.env.NODE_ENV !== "production"} sizes={sizes} className={className} />;
}

function SignalHeading({ title }: { title: string }) {
  const match = title.match(/^(.*?)(signal)(.*)$/i);
  if (!match) return title;
  return <>{match[1]}<em>{match[2]}</em>{match[3]}</>;
}

function HeroCopy({ section, slide, context, variant }: { section: HeroSection; slide: HeroSection["slides"][number]; context: BlockDesignContext; variant: HeroSection["variant"] }) {
  const eyebrow = section.eyebrow ?? slide.tag;
  const title = section.heading ?? slide.title;
  const description = section.description ?? slide.description;
  const isSignal = context.design === "signal";

  return (
    <div className="hero-copy">
      {eyebrow ? <p className={`eyebrow ${variant === "full-bleed" ? "eyebrow-light" : ""}`}>{eyebrow}</p> : null}
      <h1>{isSignal ? <SignalHeading title={title} /> : title}</h1>
      {description ? <p className="hero-description">{description}</p> : null}
      <div className="hero-actions">
        <SiteLink link={section.primaryCta ?? slide.cta} className="hero-cta hero-primary-cta" />
        <SiteLink link={section.secondaryCta} className="hero-secondary-cta" />
      </div>
    </div>
  );
}

function HeroControls({ section, active, setActive, design }: { section: HeroSection; active: number; setActive: (value: number) => void; design: BlockDesignContext["design"] }) {
  if (section.slides.length < 2) return null;
  return (
    <div className={`hero-controls hero-controls-${design}`} aria-label="Featured story navigation">
      {design === "signal" ? <span className="hero-controls-count">0{active + 1} / 0{section.slides.length}</span> : null}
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
  const variant = section.variant ?? "full-bleed";
  const classes = `block-hero hero hero-${design} hero-variant-${variant}`;
  const slide = section.slides[active];

  if (!slide) return null;

  const designContext = { design, theme: context.theme };

  if (variant === "orbit") {
    return (
      <section id={section.anchorId ?? "top"} className={classes} aria-label={section.heading ?? "Featured stories"}>
        <div className="hero-signal-copy"><HeroCopy section={section} slide={slide} context={designContext} variant={variant} /></div>
        <div className="hero-signal-aside">
          <div className="hero-orbit">
            <div className="hero-orbit-media"><HeroImage image={slide.image} alt={slide.title} className="hero-orbit-image" sizes="(max-width: 900px) 86vw, 48vw" /></div>
            <span className="hero-orbit-label">Now reading / {slide.tag}</span>
            {slide.metric ? <div className="hero-orbit-metric"><strong>{slide.metric}</strong><span>{slide.metricLabel}</span></div> : null}
            <p className="hero-orbit-caption">{slide.title}</p>
          </div>
          <HeroControls section={section} active={active} setActive={setActive} design={design} />
        </div>
        <div className="hero-orbit-ring hero-orbit-ring-one" aria-hidden="true" />
        <div className="hero-orbit-ring hero-orbit-ring-two" aria-hidden="true" />
      </section>
    );
  }

  if (variant === "split") {
    return (
      <section id={section.anchorId ?? "top"} className={classes} aria-label={section.heading ?? "Featured stories"}>
        <div className="hero-split-copy"><span className="hero-split-index" aria-hidden="true">{String(active + 1).padStart(2, "0")}</span><HeroCopy section={section} slide={slide} context={designContext} variant={variant} /><HeroControls section={section} active={active} setActive={setActive} design={design} /></div>
        <div className="hero-image"><HeroImage image={slide.image} alt={slide.title} className="hero-image-element" sizes="(max-width: 640px) 100vw, 50vw" /></div>
        <div className="hero-split-tag">{slide.tag}</div>
      </section>
    );
  }

  return (
    <section id={section.anchorId ?? "top"} className={classes} aria-label={section.heading ?? "Featured stories"}>
      <div className="hero-image"><HeroImage image={slide.image} alt={slide.title} className="hero-image-element" sizes="(max-width: 760px) 100vw, 100vw" /></div>
      <div className="hero-shade" />
      <div className="hero-content"><HeroCopy section={section} slide={slide} context={designContext} variant={variant} /></div>
      <HeroControls section={section} active={active} setActive={setActive} design={design} />
    </section>
  );
}

export function HeroBlock(props: BlockRenderProps) {
  if (props.section.__component !== "blocks.hero") return null;
  return <HeroRenderer section={props.section} context={props.context} design={props.context.designKey} />;
}
