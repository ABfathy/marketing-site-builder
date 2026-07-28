import type { CSSProperties } from "react";
import { Fragment } from "react";
import type { BlockPresentation, CmsSite, DeliveryData } from "@/lib/cms/types";
import { renderPageSection } from "../blocks/registry";
import { resolveTheme } from "@/lib/theme/resolve";
import { SiteNav } from "./site-nav";
import { SiteLink } from "./site-link";
import { SiteDocumentAttributes } from "./site-document-attributes";
import footerStyles from "./site-footer.module.css";
import styles from "./site-page.module.css";

function SiteFooter({ site, locale = "en", siteRootPath = "" }: { site: CmsSite; locale?: DeliveryData["locale"]; siteRootPath?: string }) {
  const footer = site.footer;
  if (!footer) return null;
  const columns = footer.columns ?? [];
  const legalLinks = footer.legalLinks ?? [];

  const hasFooterContent = Boolean(
    footer.description ||
      footer.note ||
      columns.length ||
      footer.copyright ||
      legalLinks.length,
  );
  if (!hasFooterContent) return null;

  const presentation: BlockPresentation = footer.presentation === "technical" || footer.presentation === "accented" ? footer.presentation : "standard";
  const brandMark = footer.brandMark === "accent-dot" ? "accent-dot" : "plain";
  const notePlacement = footer.notePlacement === "bottom" ? "bottom" : "intro";
  const presentationClass = presentation === "technical"
    ? footerStyles.presentationTechnical
    : presentation === "accented"
      ? footerStyles.presentationAccented
      : "";

  return (
    <footer className={`${footerStyles.root} ${presentationClass} ${brandMark === "accent-dot" ? footerStyles.brandMarkAccentDot : ""} site-footer site-footer-presentation-${presentation} site-footer-note-${notePlacement}`}>
      <div className={`${footerStyles.main} footer-main`}>
        <div className={`${footerStyles.intro} footer-intro`}>
          <span className={`${footerStyles.brand} footer-brand`}>
            {site.name}
            {brandMark === "accent-dot" ? <span className={footerStyles.brandAccent}>.</span> : null}
          </span>
          {footer.description ? <p className={`${footerStyles.introDescription} footer-intro-description`}>{footer.description}</p> : null}
          {footer.note && notePlacement === "intro" ? <p className={`${footerStyles.note} footer-note`}>{footer.note}</p> : null}
        </div>
        <div className={`${footerStyles.columns} footer-columns`}>
          {columns.map((column) => (
            <div key={column.heading} className={footerStyles.column}>
              <p className={`${footerStyles.columnHeading} footer-column-heading`}>{column.heading}</p>
              {column.links.map((link) => <SiteLink key={`${link.label}-${link.href}`} link={link} className={`${footerStyles.link} footer-link`} siteRootPath={siteRootPath} locale={locale} />)}
            </div>
          ))}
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

export function SitePage({ data, siteRootPath = "" }: { data: DeliveryData; siteRootPath?: string }) {
  const theme = resolveTheme(data.site.brandTheme);
  const navigationVariant = data.site.navigation?.variant ?? "standard";
  const style = {
    ...theme.cssVars,
    "--site-nav-offset": navigationVariant === "pill" ? "92px" : "73px",
    "--site-nav-offset-mobile": navigationVariant === "pill" ? "82px" : "68px",
  } as CSSProperties;

  return (
    <div
      className={`${styles.root} site`}
      data-site={data.site.slug}
      data-navigation-variant={navigationVariant}
      lang={data.locale}
      dir={data.locale === "ar" ? "rtl" : "ltr"}
      style={style}
    >
      <SiteDocumentAttributes locale={data.locale} />
      <SiteNav site={data.site} locale={data.locale} siteRootPath={siteRootPath} />
      <main>
        {data.page.sections.map((section, index) => (
          <Fragment key={`${section.__component}-${section.anchorId ?? "section"}-${index}`}>
            {renderPageSection(section, { theme, presentation: "standard", blockIndex: index, locale: data.locale, siteRootPath })}
          </Fragment>
        ))}
      </main>
      <SiteFooter site={data.site} locale={data.locale} siteRootPath={siteRootPath} />
    </div>
  );
}
