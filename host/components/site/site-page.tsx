import type { CSSProperties } from "react";
import { Fragment } from "react";
import type { CmsSite, DeliveryData } from "@/lib/cms/types";
import { renderPageSection } from "../blocks/registry";
import { resolveTheme } from "@/lib/theme/resolve";
import { SiteNav } from "./site-nav";
import { SiteLink } from "./site-link";

function SiteFooter({ site }: { site: CmsSite }) {
  const footer = site.footer;
  if (!footer) return null;

  return (
    <footer className="site-footer">
      <div className="footer-main page-width">
        <div className="footer-intro">
          <span className="footer-brand">{site.name}</span>
          {footer.description ? <p>{footer.description}</p> : null}
          {footer.note ? <p className="footer-note">{footer.note}</p> : null}
        </div>
        <div className="footer-columns">
          {footer.columns.map((column) => (
            <div key={column.heading}>
              <p className="footer-column-heading">{column.heading}</p>
              {column.links.map((link) => <SiteLink key={`${link.label}-${link.href}`} link={link} className="footer-link" />)}
            </div>
          ))}
        </div>
      </div>
      <div className="footer-bottom page-width">
        <span>{footer.copyright ?? `© ${new Date().getFullYear()} ${site.name}`}</span>
        <div>{footer.legalLinks.map((link) => <SiteLink key={`${link.label}-${link.href}`} link={link} className="footer-legal-link" />)}</div>
      </div>
    </footer>
  );
}

export function SitePage({ data }: { data: DeliveryData }) {
  const theme = resolveTheme(data.site.brandTheme);
  const style = theme.cssVars as CSSProperties;

  return (
    <div
      className={`site site-design-${theme.designKey}`}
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
      <SiteFooter site={data.site} />
    </div>
  );
}
