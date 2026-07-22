"use client";

import Image from "next/image";
import { useState } from "react";
import type { HeroSection } from "@/lib/cms/types";
import { SiteLink } from "../../site/site-link";
import type { BlockRenderProps } from "../types";
import { sharedStyles, type BlockDesignContext } from "../shared";
import styles from "./hero.module.css";

const designClasses: Record<BlockDesignContext["design"], string> = {
  atelier: styles.atelier,
  meridian: styles.meridian,
  signal: styles.signal,
  custom: styles.custom ?? "",
};

const variantClasses: Record<NonNullable<HeroSection["variant"]> | "full-bleed", string> = {
  "full-bleed": styles.fullBleed,
  split: styles.split,
  orbit: styles.orbit,
};

function joinClasses(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function HeroImage({ image, alt, className, sizes = "(max-width: 760px) 100vw, 50vw" }: { image: HeroSection["slides"][number]["image"]; alt: string; className: string; sizes?: string }) {
  if (!image?.url) return <div className={joinClasses(styles.imageElement, styles.imagePlaceholderDark, "image-placeholder image-placeholder-dark", className)} role="img" aria-label={alt} />;
  return <Image src={image.url} alt={image.alternativeText ?? alt} fill priority unoptimized={process.env.NODE_ENV !== "production"} sizes={sizes} className={joinClasses(styles.imageElement, className)} />;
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
    <div className={`${styles.copy} hero-copy`}>
      {eyebrow ? <p className={joinClasses(sharedStyles.eyebrow, "eyebrow", variant === "full-bleed" && sharedStyles.eyebrowLight)}>{eyebrow}</p> : null}
      <h1>{isSignal ? <SignalHeading title={title} /> : title}</h1>
      {description ? <p className={`${styles.description} hero-description`}>{description}</p> : null}
      <div className={`${styles.actions} hero-actions`}>
        <SiteLink link={section.primaryCta ?? slide.cta} className={`${styles.cta} hero-cta hero-primary-cta`} />
        <SiteLink link={section.secondaryCta} className={`${styles.secondaryCta} hero-secondary-cta`} />
      </div>
    </div>
  );
}

function HeroControls({ section, active, setActive, variant }: { section: HeroSection; active: number; setActive: (value: number) => void; variant: HeroSection["variant"] }) {
  if (section.slides.length < 2) return null;
  return (
    <div className={`${styles.controls} hero-controls hero-controls-${variant ?? "full-bleed"}`} aria-label="Featured story navigation">
      {variant === "orbit" ? <span className={`${styles.controlsCount} hero-controls-count`}>0{active + 1} / 0{section.slides.length}</span> : null}
      <button type="button" className={`${styles.arrow} hero-arrow`} onClick={() => setActive((active - 1 + section.slides.length) % section.slides.length)} aria-label="Previous slide">←</button>
      <div className={`${styles.progress} hero-progress`}>
        {section.slides.map((item, index) => (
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
      <button type="button" className={`${styles.arrow} hero-arrow`} onClick={() => setActive((active + 1) % section.slides.length)} aria-label="Next slide">→</button>
    </div>
  );
}

export function HeroRenderer({ section, context, design }: { section: HeroSection; context: BlockRenderProps["context"]; design: BlockDesignContext["design"] }) {
  const [active, setActive] = useState(0);
  const slides = section.slides ?? [];
  const variant = section.variant === "split" || section.variant === "orbit" || section.variant === "full-bleed" ? section.variant : "full-bleed";
  const safeSection = { ...section, slides };
  const classes = joinClasses("block-hero", "hero", `hero-${design}`, `hero-variant-${variant}`, styles.root, designClasses[design], variantClasses[variant]);
  const slide = slides[active];

  if (!slide?.title) return null;

  const designContext = { design, theme: context.theme };

  if (variant === "orbit") {
    return (
      <section id={section.anchorId ?? "top"} className={classes} aria-label={section.heading ?? "Featured stories"}>
        <div className={`${styles.orbitCopy} hero-orbit-copy`}><HeroCopy section={safeSection} slide={slide} context={designContext} variant={variant} /></div>
        <div className={`${styles.orbitAside} hero-orbit-aside`}>
          <div className={`${styles.orbitCard} hero-orbit`}>
            <div className={`${styles.orbitMedia} hero-orbit-media`}><HeroImage image={slide.image} alt={slide.title} className={`${styles.orbitImage} hero-orbit-image`} sizes="(max-width: 900px) 86vw, 48vw" /></div>
            <span className={`${styles.orbitLabel} hero-orbit-label`}>Now reading / {slide.tag}</span>
            {slide.metric ? <div className={`${styles.orbitMetric} hero-orbit-metric`}><strong>{slide.metric}</strong><span>{slide.metricLabel}</span></div> : null}
            <p className={`${styles.orbitCaption} hero-orbit-caption`}>{slide.title}</p>
          </div>
          <HeroControls section={safeSection} active={active} setActive={setActive} variant={variant} />
        </div>
        <div className={`${styles.orbitRing} ${styles.orbitRingOne} hero-orbit-ring hero-orbit-ring-one`} aria-hidden="true" />
        <div className={`${styles.orbitRing} ${styles.orbitRingTwo} hero-orbit-ring hero-orbit-ring-two`} aria-hidden="true" />
      </section>
    );
  }

  if (variant === "split") {
    return (
      <section id={section.anchorId ?? "top"} className={classes} aria-label={section.heading ?? "Featured stories"}>
        <div className={`${styles.splitCopy} hero-split-copy`}><span className={`${styles.splitIndex} hero-split-index`} aria-hidden="true">{String(active + 1).padStart(2, "0")}</span><HeroCopy section={safeSection} slide={slide} context={designContext} variant={variant} /><HeroControls section={safeSection} active={active} setActive={setActive} variant={variant} /></div>
        <div className={`${styles.image} hero-image`}><HeroImage image={slide.image} alt={slide.title} className="hero-image-element" sizes="(max-width: 640px) 100vw, 50vw" /></div>
        <div className={`${styles.splitTag} hero-split-tag`}>{slide.tag}</div>
      </section>
    );
  }

  return (
    <section id={section.anchorId ?? "top"} className={classes} aria-label={section.heading ?? "Featured stories"}>
      <div className={`${styles.image} hero-image`}><HeroImage image={slide.image} alt={slide.title} className="hero-image-element" sizes="(max-width: 760px) 100vw, 100vw" /></div>
      <div className={`${styles.shade} hero-shade`} />
      <div className={`${styles.content} hero-content`}><HeroCopy section={safeSection} slide={slide} context={designContext} variant={variant} /></div>
      <HeroControls section={safeSection} active={active} setActive={setActive} variant={variant} />
    </section>
  );
}

export function HeroBlock(props: BlockRenderProps) {
  if (props.section.__component !== "blocks.hero") return null;
  return <HeroRenderer section={props.section} context={props.context} design={props.context.designKey} />;
}
