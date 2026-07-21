import type { MouseEventHandler } from "react";
import type { CmsLink } from "@/lib/cms/types";

function usableHref(href: string) {
  const value = href.trim();
  if (!value || value.includes(":slug")) return "#";
  if (value.startsWith("/") || value.startsWith("#") || value.startsWith("mailto:") || value.startsWith("tel:")) return value;
  if (/^https?:\/\//i.test(value)) return value;
  return "#";
}

export function SiteLink({ link, className = "", onClick }: { link?: CmsLink | null; className?: string; onClick?: MouseEventHandler<HTMLAnchorElement> }) {
  if (!link) return null;

  return (
    <a
      className={`site-link site-link-${link.variant ?? "default"} ${className}`}
      href={usableHref(link.href)}
      target={link.openInNewTab ? "_blank" : undefined}
      rel={link.openInNewTab ? "noopener noreferrer" : undefined}
      onClick={onClick}
    >
      {link.label}
    </a>
  );
}
