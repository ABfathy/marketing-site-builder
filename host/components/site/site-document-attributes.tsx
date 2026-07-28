"use client";

import { useEffect } from "react";
import { DEFAULT_LOCALE, type SiteLocale } from "@/lib/site/locale";

export function SiteDocumentAttributes({ locale }: { locale: SiteLocale }) {
  useEffect(() => {
    const root = document.documentElement;
    const previousLang = root.lang;
    const previousDir = root.dir;
    root.lang = locale;
    root.dir = locale === "ar" ? "rtl" : "ltr";

    return () => {
      root.lang = previousLang || DEFAULT_LOCALE;
      root.dir = previousDir || "ltr";
    };
  }, [locale]);

  return null;
}
