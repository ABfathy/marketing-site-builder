import type { CmsLink } from "@/lib/cms/types";

function usableHref(href: string) {
  return href.includes(":slug") ? "#" : href;
}

export function SiteLink({ link, className = "" }: { link?: CmsLink | null; className?: string }) {
  if (!link) return null;

  return (
    <a
      className={`site-link site-link-${link.variant ?? "default"} ${className}`}
      href={usableHref(link.href)}
      target={link.openInNewTab ? "_blank" : undefined}
      rel={link.openInNewTab ? "noreferrer" : undefined}
    >
      {link.label}
    </a>
  );
}
