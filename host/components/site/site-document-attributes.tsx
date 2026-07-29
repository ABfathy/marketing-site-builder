"use client";

import { useEffect } from "react";
import { DEFAULT_LOCALE, type SiteLocale } from "@/lib/site/locale";

export function SiteDocumentAttributes({ locale, updateDocument = true }: { locale: SiteLocale; updateDocument?: boolean }) {
  useEffect(() => {
    if (!updateDocument) return;

    const root = document.documentElement;
    root.lang = locale;
    root.dir = locale === "ar" ? "rtl" : "ltr";

    return () => {
      root.lang = DEFAULT_LOCALE;
      root.dir = "ltr";
    };
  }, [locale, updateDocument]);

  return null;
}
