import type { ImageBannerSection } from "@/lib/cms/types";
import { Media } from "../shared";
import { SiteLink } from "../../site/site-link";
import type { BlockRenderProps } from "../types";

export function ImageBannerRenderer({ section, context }: { section: ImageBannerSection; context: BlockRenderProps["context"] }) {
  return (
    <section id={section.anchorId ?? undefined} className={`block-image-banner image-banner image-banner-${section.variant ?? "editorial"} image-banner-${section.overlay ?? "dark"} image-banner-${context.designKey}`}>
      <div className="image-banner-media"><Media image={section.image} alt={section.heading} className="image-banner-image" /></div>
      <div className="image-banner-overlay" />
      <div className="image-banner-pattern" aria-hidden="true" />
      <div className="image-banner-content">
        {section.eyebrow ? <p className="eyebrow eyebrow-light">{section.eyebrow}</p> : null}
        {section.badgeLabel && context.designKey !== "signal" ? <span className="image-banner-badge">{section.badgeLabel}</span> : null}
        <h2>{section.heading}</h2>
        {section.description ? <p>{section.description}</p> : null}
        <SiteLink link={section.link} className="banner-link" />
      </div>
      {section.badgeLabel ? <span className="image-banner-floating-badge" aria-hidden="true">{context.designKey === "signal" ? section.badgeLabel.replace(" ", "\n").replace(" ", "\n") : section.badgeLabel}</span> : null}
    </section>
  );
}

export function ImageBannerBlock(props: BlockRenderProps) {
  if (props.section.__component !== "blocks.image-banner") return null;
  return <ImageBannerRenderer section={props.section} context={props.context} />;
}
