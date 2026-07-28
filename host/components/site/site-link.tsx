import type { MouseEventHandler } from "react";
import Link from "next/link";
import type { CmsLink } from "@/lib/cms/types";
import { localizedSitePath, type SiteLocale } from "@/lib/site/locale";

function usableHref(href: string, siteRootPath: string, locale: SiteLocale) {
  const value = href.trim();
  if (!value || value.includes(":slug")) return "#";
  if (value.startsWith("//")) return "#";
  if (value.startsWith("/")) return localizedSitePath(value, siteRootPath, locale);
  if (value.startsWith("#") || value.startsWith("mailto:") || value.startsWith("tel:")) return value;
  if (/^https?:\/\//i.test(value)) return value;
  return "#";
}

export function SiteLink({ link, className = "", onClick, siteRootPath = "", locale = "en" }: { link?: CmsLink | null; className?: string; onClick?: MouseEventHandler<HTMLAnchorElement>; siteRootPath?: string; locale?: SiteLocale }) {
  if (!link) return null;

  const href = usableHref(link.href, siteRootPath, locale);
  const props = {
    className: `site-link site-link-${link.variant ?? "default"} ${className}`,
    href,
    target: link.openInNewTab ? "_blank" : undefined,
    rel: link.openInNewTab ? "noopener noreferrer" : undefined,
    onClick,
  };

  if (href.startsWith("/") || href.startsWith("#")) return <Link {...props}>{link.label}</Link>;
  return <a {...props}>{link.label}</a>;
}
