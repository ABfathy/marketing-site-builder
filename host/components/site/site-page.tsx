import type { CSSProperties } from "react";
import { Fragment } from "react";
import type { CmsSite, DeliveryData } from "@/lib/cms/types";
import type { ResolvedThemeTokens } from "@/lib/theme/resolve";
import { renderPageSection } from "../blocks/registry";
import { resolveTheme } from "@/lib/theme/resolve";
import { SiteNav } from "./site-nav";
import { SiteLink } from "./site-link";
import footerStyles from "./site-footer.module.css";
import styles from "./site-page.module.css";

function SiteFooter({ site, design }: { site: CmsSite; design: ResolvedThemeTokens["designKey"] }) {
  const footer = site.footer;
  if (!footer) return null;

  return (
    <footer className={`${footerStyles.root} ${footerStyles[design]} site-footer site-footer-${design}`}>
      <div className={`${footerStyles.main} footer-main`}>
        <div className={`${footerStyles.intro} footer-intro`}>
          <span className={`${footerStyles.brand} footer-brand`}>
            {site.name}
            {design === "signal" ? <span className={footerStyles.brandAccent}>.</span> : null}
          </span>
          {footer.description ? <p className={`${footerStyles.introDescription} footer-intro-description`}>{footer.description}</p> : null}
          {footer.note && design !== "signal" ? <p className={`${footerStyles.note} footer-note`}>{footer.note}</p> : null}
        </div>
        <div className={`${footerStyles.columns} footer-columns`}>
          {footer.columns.map((column) => (
            <div key={column.heading} className={footerStyles.column}>
              <p className={`${footerStyles.columnHeading} footer-column-heading`}>{column.heading}</p>
              {column.links.map((link) => <SiteLink key={`${link.label}-${link.href}`} link={link} className={`${footerStyles.link} footer-link`} />)}
            </div>
          ))}
        </div>
      </div>
      <div className={`${footerStyles.bottom} footer-bottom`}>
        <span>{footer.copyright ?? `© ${new Date().getFullYear()} ${site.name}`}</span>
        {design === "signal" && footer.note ? <span className={`${footerStyles.note} footer-note`}>{footer.note}</span> : null}
        {footer.legalLinks.length ? <div className={footerStyles.bottomLinks}>{footer.legalLinks.map((link) => <SiteLink key={`${link.label}-${link.href}`} link={link} className={`${footerStyles.legalLink} footer-legal-link`} />)}</div> : null}
      </div>
    </footer>
  );
}

export function SitePage({ data }: { data: DeliveryData }) {
  const theme = resolveTheme(data.site.brandTheme);
  const style = theme.cssVars as CSSProperties;

  return (
    <div
      className={`${styles.root} site site-design-${theme.designKey}`}
      data-design={theme.designKey}
      data-requested-design={theme.requestedDesignKey}
      style={style}
    >
      <SiteNav site={data.site} design={theme.designKey} />
      <main>
        {data.page.sections.map((section, index) => (
          <Fragment key={`${section.__component}-${section.anchorId ?? "section"}-${index}`}>
            {renderPageSection(section, { designKey: theme.designKey, theme, blockIndex: index })}
          </Fragment>
        ))}
      </main>
      <SiteFooter site={data.site} design={theme.designKey} />
    </div>
  );
}
