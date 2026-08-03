import type { CSSProperties } from "react";
import type { BlockPresentation, CmsSite, DeliveryData } from "@/lib/cms/types";
import { SiteLink } from "./site-link";
import footerStyles from "./site-footer.module.css";

export function SiteFooter({ site, locale = "en", siteRootPath = "" }: { site: CmsSite; locale?: DeliveryData["locale"]; siteRootPath?: string }) {
  const footer = site.footer;
  if (!footer) return null;
  const columns = footer.columns ?? [];
  const legalLinks = footer.legalLinks ?? [];

  const hasFooterContent = Boolean(footer.description || footer.note || columns.length || footer.copyright || legalLinks.length);
  if (!hasFooterContent) return null;

  const presentation: BlockPresentation = footer.presentation === "technical" || footer.presentation === "accented" ? footer.presentation : "standard";
  const brandMark = footer.brandMark === "accent-dot" ? "accent-dot" : "plain";
  const notePlacement = footer.notePlacement === "bottom" ? "bottom" : "intro";
  const presentationClass = presentation === "technical" ? footerStyles.presentationTechnical : presentation === "accented" ? footerStyles.presentationAccented : "";
  const footerStyle = { "--site-footer-column-count": String(Math.max(columns.length, 1)) } as CSSProperties;

  return (
    <footer style={footerStyle} data-footer-columns={columns.length ? "true" : "false"} className={`${footerStyles.root} ${presentationClass} ${brandMark === "accent-dot" ? footerStyles.brandMarkAccentDot : ""} site-footer site-footer-presentation-${presentation} site-footer-brand-mark-${brandMark} site-footer-note-${notePlacement}`}>
      <div className={`${footerStyles.main} footer-main`}>
        <div className={`${footerStyles.intro} footer-intro`}>
          <span className={`${footerStyles.brand} footer-brand`}>{site.name}{brandMark === "accent-dot" ? <span className={footerStyles.brandAccent}>.</span> : null}</span>
          {footer.description ? <p className={`${footerStyles.introDescription} footer-intro-description`}>{footer.description}</p> : null}
          {footer.note && notePlacement === "intro" ? <p className={`${footerStyles.note} footer-note`}>{footer.note}</p> : null}
        </div>
        <div className={`${footerStyles.columns} footer-columns`}>
          {columns.map((column) => <div key={column.heading} className={footerStyles.column}><p className={`${footerStyles.columnHeading} footer-column-heading`}>{column.heading}</p>{column.links.map((link) => <SiteLink key={`${link.label}-${link.href}`} link={link} className={`${footerStyles.link} footer-link`} siteRootPath={siteRootPath} locale={locale} />)}</div>)}
        </div>
      </div>
      <div className={`${footerStyles.bottom} footer-bottom`}>
        <span>{footer.copyright ?? `© ${new Date().getFullYear()} ${site.name}`}</span>
        {notePlacement === "bottom" && footer.note ? <span className={`${footerStyles.note} footer-note`}>{footer.note}</span> : null}
        {legalLinks.length ? <div className={footerStyles.bottomLinks}>{legalLinks.map((link) => <SiteLink key={`${link.label}-${link.href}`} link={link} className={`${footerStyles.legalLink} footer-legal-link`} siteRootPath={siteRootPath} locale={locale} />)}</div> : null}
      </div>
    </footer>
  );
}
