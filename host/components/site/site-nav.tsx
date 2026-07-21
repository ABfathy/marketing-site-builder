"use client";

import Image from "next/image";
import { useState } from "react";
import type { CmsSite } from "@/lib/cms/types";
import type { RegisteredDesignKey } from "@/lib/theme/resolve";
import { SiteLink } from "./site-link";

export function SiteNav({ site, design }: { site: CmsSite; design: RegisteredDesignKey }) {
  const [open, setOpen] = useState(false);
  const navigation = site.navigation;

  return (
    <header className={`site-nav site-nav-${design} site-nav-variant-${navigation?.variant ?? "standard"}`}>
      <div className="site-nav-inner">
        <a className="site-brand" href="#top" aria-label={`${site.name} home`}>
          {site.logo?.url ? (
            <Image src={site.logo.url} alt={site.logo.alternativeText ?? site.name} width={120} height={36} priority unoptimized={process.env.NODE_ENV !== "production"} />
          ) : (
            <span>{site.name}</span>
          )}
        </a>

        <button
          className="menu-toggle"
          type="button"
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpen((current) => !current)}
        >
          <span />
          <span />
          <span />
          <span className="sr-only">Toggle navigation</span>
        </button>

        <nav id="site-menu" className={`site-menu ${open ? "is-open" : ""}`} aria-label="Primary navigation">
          <div className="site-menu-links">
            {navigation?.links.map((link) => (
              <SiteLink key={`${link.label}-${link.href}`} link={link} className="nav-link" />
            ))}
          </div>
          <div className="site-menu-actions">
            <SiteLink link={navigation?.secondaryAction} className="nav-action-secondary" />
            <SiteLink link={navigation?.primaryAction} className="nav-action-primary" />
          </div>
        </nav>
      </div>
    </header>
  );
}
