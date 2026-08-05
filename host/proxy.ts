import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getHostEnvironment } from "@/lib/env";
import {
  DEFAULT_LOCALE,
  LOCALE_PREFERENCE_COOKIE,
  SITE_LOCALE_HEADER,
  isSiteLocale,
  localeFromAcceptLanguage,
  localeFromPathname,
  pathnameWithLocale,
} from "@/lib/site/locale";
import {
  resolveTenantHost,
  SITE_HOME_HEADER,
} from "@/lib/tenant/routing";

function preferredLocaleForRequest(request: NextRequest) {
  const cookieLocale = request.cookies.get(LOCALE_PREFERENCE_COOKIE)?.value;
  return isSiteLocale(cookieLocale)
    ? cookieLocale
    : localeFromAcceptLanguage(request.headers.get("accept-language"));
}

function isPlatformMetadataPath(pathname: string): boolean {
  return /^\/(?:robots\.txt|sitemap(?:-[^/]+)?\.xml)$/.test(pathname);
}

export function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete(SITE_HOME_HEADER);
  requestHeaders.delete(SITE_LOCALE_HEADER);

  // Metadata routes belong to Next.js, even on tenant hosts. Rewriting these
  // requests as CMS page content would turn SEO endpoints into soft 404s.
  if (isPlatformMetadataPath(request.nextUrl.pathname)) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  const rootDomain = getHostEnvironment().rootDomain;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const tenant = resolveTenantHost(host, rootDomain);
  if (!tenant) {
    if (request.nextUrl.pathname === "/site-content" || request.nextUrl.pathname.startsWith("/site-content/")) {
      const destination = request.nextUrl.clone();
      destination.pathname = "/__dashboard-not-found";
      return NextResponse.rewrite(destination, { request: { headers: requestHeaders } });
    }

    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  const requestedLocale = localeFromPathname(request.nextUrl.pathname);
  if (requestedLocale.explicit) {
    const canonicalPath = pathnameWithLocale(request.nextUrl.pathname, requestedLocale.locale);
    if (canonicalPath !== request.nextUrl.pathname) {
      const destination = request.nextUrl.clone();
      destination.pathname = canonicalPath;
      return NextResponse.redirect(destination);
    }
  }

  const preferredLocale = preferredLocaleForRequest(request);
  if (!requestedLocale.explicit && preferredLocale !== DEFAULT_LOCALE) {
    const destination = request.nextUrl.clone();
    destination.pathname = pathnameWithLocale(request.nextUrl.pathname, preferredLocale);
    return NextResponse.redirect(destination);
  }

  requestHeaders.set(SITE_LOCALE_HEADER, requestedLocale.explicit ? requestedLocale.locale : preferredLocale);

  requestHeaders.set(SITE_HOME_HEADER, requestedLocale.locale === "ar" ? "/ar" : "/");

  const destination = request.nextUrl.clone();
  destination.pathname = `/site-content/${tenant}${request.nextUrl.pathname === "/" ? "" : request.nextUrl.pathname}`;
  return NextResponse.rewrite(destination, { request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/((?!api|_next|favicon.ico|robots.txt|sitemap(?:-[^/]+)?\\.xml).*)"],
};
