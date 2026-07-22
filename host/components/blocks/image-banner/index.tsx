import type { ImageBannerSection } from "@/lib/cms/types";
import { Media, sharedStyles } from "../shared";
import { SiteLink } from "../../site/site-link";
import type { BlockRenderProps } from "../types";
import styles from "./image-banner.module.css";

export function ImageBannerRenderer({ section, context }: { section: ImageBannerSection; context: BlockRenderProps["context"] }) {
  return (
    <section id={section.anchorId ?? undefined} className={`block-image-banner image-banner image-banner-${section.variant ?? "editorial"} image-banner-${section.overlay ?? "dark"} image-banner-${context.designKey} ${styles.root} ${styles[section.overlay ?? "dark"]} ${styles[context.designKey]}`}>
      <div className={`${styles.media} image-banner-media`}><Media image={section.image} alt={section.heading} className={`${styles.image} image-banner-image`} /></div>
      <div className={`${styles.overlay} image-banner-overlay`} />
      <div className={`${styles.pattern} image-banner-pattern`} aria-hidden="true" />
      <div className={`${styles.content} image-banner-content`}>
        {section.eyebrow ? <p className={`${sharedStyles.eyebrow} eyebrow ${sharedStyles.eyebrowLight}`}>{section.eyebrow}</p> : null}
        {section.badgeLabel && context.designKey !== "signal" ? <span className={`${styles.badge} image-banner-badge`}>{section.badgeLabel}</span> : null}
        <h2>{section.heading}</h2>
        {section.description ? <p className={`${styles.description} image-banner-description`}>{section.description}</p> : null}
        <SiteLink link={section.link} className={`${styles.link} banner-link`} />
      </div>
      {section.badgeLabel ? <span className={`${styles.floatingBadge} image-banner-floating-badge`} aria-hidden="true">{context.designKey === "signal" ? section.badgeLabel.replace(" ", "\n").replace(" ", "\n") : section.badgeLabel}</span> : null}
    </section>
  );
}

export function ImageBannerBlock(props: BlockRenderProps) {
  if (props.section.__component !== "blocks.image-banner") return null;
  return <ImageBannerRenderer section={props.section} context={props.context} />;
}
