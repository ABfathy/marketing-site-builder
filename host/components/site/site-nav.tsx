"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { shouldUnoptimizeMedia } from "@/lib/cms/media";
import type { CmsSite } from "@/lib/cms/types";
import type { BlockPresentation } from "@/lib/cms/types";
import type { SiteLocale } from "@/lib/site/locale";
import { getSiteCopy } from "@/lib/site/ui-copy";
import { LanguageSwitcher } from "./language-switcher";
import { SiteLink } from "./site-link";
import styles from "./site-nav.module.css";

const presentationClasses: Record<BlockPresentation, string> = {
  standard: styles.presentationStandard ?? "",
  technical: styles.presentationTechnical ?? "",
  accented: styles.presentationAccented ?? "",
};

const variantClasses: Record<"standard" | "pill" | "compact", string> = {
  standard: styles.variantStandard,
  pill: styles.variantPill,
  compact: styles.variantCompact,
};

const linksAlignmentClasses: Record<"left" | "center" | "right", string> = {
  left: styles.linksLeft,
  center: styles.linksCenter,
  right: styles.linksRight,
};

export function SiteNav({ site, locale = "en", siteRootPath = "", preview = false }: { site: CmsSite; locale?: SiteLocale; siteRootPath?: string; preview?: boolean }) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const navigation = site.navigation;
  const navigationLinks = navigation?.links ?? [];
  const labels = getSiteCopy(locale);

  useEffect(() => {
    if (!open) return;

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  function closeMenu() {
    setOpen(false);
  }

  const linksAlignment = navigation?.linksAlignment ?? "center";
  const variant = navigation?.variant === "pill" ? "pill" : navigation?.variant === "compact" ? "compact" : "standard";
  const presentation = navigation?.presentation === "technical" || navigation?.presentation === "accented" ? navigation.presentation : "standard";
  const brandMark = navigation?.brandMark === "accent-dots" ? "accent-dots" : "plain";

  return (
    <header className={`${styles.root} ${preview ? styles.preview : ""} ${presentationClasses[presentation]} ${variantClasses[variant]} ${brandMark === "accent-dots" ? styles.brandMarkAccentDots : ""} ${navigation?.accentRule ? styles.hasAccentRule : ""} site-nav site-nav-presentation-${presentation} site-nav-variant-${variant} site-nav-brand-mark-${brandMark} site-nav-accent-rule-${navigation?.accentRule ? "on" : "off"}`}>
      <div className={`${styles.inner} site-nav-inner`}>
        <Link className={`${styles.brand} site-brand`} href="#top" aria-label={`${site.name} ${labels.home}`} onClick={closeMenu}>
          {site.logo?.url ? (
            <Image src={site.logo.url} alt={locale === "ar" ? site.name : site.logo.alternativeText?.trim() || site.name} width={120} height={36} loading="eager" unoptimized={shouldUnoptimizeMedia(site.logo.url)} />
          ) : (
            <span>{site.name}</span>
          )}
        </Link>

        <button
          ref={toggleRef}
          className={`${styles.toggle} ${open ? styles.isOpen : ""} menu-toggle ${open ? "is-open" : ""}`}
          type="button"
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label={labels.toggleNavigation}
          onClick={() => setOpen((current) => !current)}
        >
          <span />
          <span />
          <span />
          <span className={`${styles.srOnly} sr-only`}>{labels.toggleNavigation}</span>
        </button>

        <nav id="site-menu" className={`${styles.menu} ${open ? styles.isOpen : ""} site-menu ${open ? "is-open" : ""}`} aria-label={labels.navigation}>
          <div className={`${styles.menuLinks} ${linksAlignmentClasses[linksAlignment]} site-menu-links site-menu-links-${linksAlignment}`}>
            {navigationLinks.map((link) => (
              <SiteLink key={`${link.label}-${link.href}`} link={link} className={`${styles.navLink} nav-link`} onClick={closeMenu} siteRootPath={siteRootPath} locale={locale} />
            ))}
          </div>
          <div className={`${styles.menuActions} site-menu-actions`}>
            <LanguageSwitcher locale={locale} siteSlug={site.slug} />
            <SiteLink link={navigation?.secondaryAction} className={`${styles.secondary} nav-action-secondary`} onClick={closeMenu} siteRootPath={siteRootPath} locale={locale} />
            <SiteLink link={navigation?.primaryAction} className={`${styles.primary} nav-action-primary`} onClick={closeMenu} siteRootPath={siteRootPath} locale={locale} />
          </div>
        </nav>
      </div>
    </header>
  );
}
