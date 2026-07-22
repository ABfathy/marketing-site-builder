"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { CmsSite } from "@/lib/cms/types";
import type { RegisteredDesignKey } from "@/lib/theme/resolve";
import { SiteLink } from "./site-link";
import styles from "./site-nav.module.css";

const designClasses: Record<RegisteredDesignKey, string> = {
  atelier: styles.atelier,
  meridian: styles.meridian,
  signal: styles.signal,
  custom: styles.custom ?? "",
};

const variantClasses: Record<"standard" | "pill", string> = {
  standard: styles.variantStandard,
  pill: styles.variantPill,
};

const linksAlignmentClasses: Record<"left" | "center" | "right", string> = {
  left: styles.linksLeft,
  center: styles.linksCenter,
  right: styles.linksRight,
};

export function SiteNav({ site, design }: { site: CmsSite; design: RegisteredDesignKey }) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const navigation = site.navigation;
  const navigationLinks = navigation?.links ?? [];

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
  const variant = navigation?.variant === "pill" ? "pill" : "standard";

  return (
    <header className={`${styles.root} ${designClasses[design]} ${variantClasses[variant]} site-nav site-nav-${design} site-nav-variant-${variant}`}>
      <div className={`${styles.inner} site-nav-inner`}>
        <a className={`${styles.brand} site-brand`} href="#top" aria-label={`${site.name} home`} onClick={closeMenu}>
          {site.logo?.url ? (
            <Image src={site.logo.url} alt={site.logo.alternativeText ?? site.name} width={120} height={36} priority unoptimized={process.env.NODE_ENV !== "production"} />
          ) : (
            <span>{site.name}</span>
          )}
        </a>

        <button
          ref={toggleRef}
          className={`${styles.toggle} ${open ? styles.isOpen : ""} menu-toggle ${open ? "is-open" : ""}`}
          type="button"
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label="Toggle navigation"
          onClick={() => setOpen((current) => !current)}
        >
          <span />
          <span />
          <span />
          <span className={`${styles.srOnly} sr-only`}>Toggle navigation</span>
        </button>

        <nav id="site-menu" className={`${styles.menu} ${open ? styles.isOpen : ""} site-menu ${open ? "is-open" : ""}`} aria-label="Primary navigation">
          <div className={`${styles.menuLinks} ${linksAlignmentClasses[linksAlignment]} site-menu-links site-menu-links-${linksAlignment}`}>
            {navigationLinks.map((link) => (
              <SiteLink key={`${link.label}-${link.href}`} link={link} className={`${styles.navLink} nav-link`} onClick={closeMenu} />
            ))}
          </div>
          <div className={`${styles.menuActions} site-menu-actions`}>
            <SiteLink link={navigation?.secondaryAction} className={`${styles.secondary} nav-action-secondary`} onClick={closeMenu} />
            <SiteLink link={navigation?.primaryAction} className={`${styles.primary} nav-action-primary`} onClick={closeMenu} />
          </div>
        </nav>
      </div>
    </header>
  );
}
