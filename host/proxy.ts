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
  getTenantHomeRedirectPath,
  resolveLegacyPathTenantRequest,
  resolveTenantRequest,
  SITE_HOME_HEADER,
} from "@/lib/tenant/routing";

function isLocalHostname(hostname: string) {
  const normalized = hostname.toLowerCase();
  return normalized === "localhost" || normalized === "127.0.0.1" || normalized === "::1" || normalized === "[::1]";
}

function preferredLocaleForRequest(request: NextRequest) {
  const cookieLocale = request.cookies.get(LOCALE_PREFERENCE_COOKIE)?.value;
  return isSiteLocale(cookieLocale)
    ? cookieLocale
    : localeFromAcceptLanguage(request.headers.get("accept-language"));
}

function redirectToCanonicalTenantHost(
  request: NextRequest,
  tenant: string,
  pathname: string,
  rootDomain?: string,
) {
  const destination = request.nextUrl.clone();

  if (isLocalHostname(destination.hostname)) {
    destination.hostname = `${tenant}.localhost`;
  } else if (rootDomain) {
    destination.hostname = `${tenant}.${rootDomain}`;
    destination.port = "";
    destination.protocol = "https:";
  } else {
    return null;
  }

  destination.pathname = pathname;
  return NextResponse.redirect(destination);
}

export function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete(SITE_HOME_HEADER);

  const rootDomain = getHostEnvironment().rootDomain;
  const host = request.headers.get("host") ?? "";

  const resolved = resolveTenantRequest(host, request.nextUrl.pathname, rootDomain);
  const legacyResolved = resolved?.source === "path" ? resolved : resolveLegacyPathTenantRequest(host, request.nextUrl.pathname, rootDomain);

  if (legacyResolved?.source === "path") {
    const requestedLocale = localeFromPathname(legacyResolved.path);
    const preferredLocale = requestedLocale.explicit ? requestedLocale.locale : preferredLocaleForRequest(request);
    const contentPath = requestedLocale.explicit ? requestedLocale.path : legacyResolved.path;
    const canonicalPath = pathnameWithLocale(contentPath, "", preferredLocale);
    const redirect = redirectToCanonicalTenantHost(request, legacyResolved.tenant, canonicalPath, rootDomain);
    if (redirect) return redirect;
  }

  if (!resolved) return NextResponse.next({ request: { headers: requestHeaders } });

  const requestedLocale = localeFromPathname(resolved.path);
  if (requestedLocale.explicit) {
    const canonicalPath = pathnameWithLocale(request.nextUrl.pathname, resolved.tenant, requestedLocale.locale);
    if (canonicalPath !== request.nextUrl.pathname) {
      const destination = request.nextUrl.clone();
      destination.pathname = canonicalPath;
      return NextResponse.redirect(destination);
    }
  }

  const preferredLocale = preferredLocaleForRequest(request);
  if (!requestedLocale.explicit && preferredLocale !== DEFAULT_LOCALE) {
    const destination = request.nextUrl.clone();
    destination.pathname = pathnameWithLocale(request.nextUrl.pathname, resolved.tenant, preferredLocale);
    return NextResponse.redirect(destination);
  }

  requestHeaders.set(SITE_LOCALE_HEADER, requestedLocale.explicit ? requestedLocale.locale : preferredLocale);

  const siteHomePath =
    getTenantHomeRedirectPath(request.nextUrl.pathname, resolved) ??
    (requestedLocale.locale === "ar" ? "/ar" : "/");
  requestHeaders.set(SITE_HOME_HEADER, siteHomePath);

  if (resolved.source === "path") return NextResponse.next({ request: { headers: requestHeaders } });

  const destination = request.nextUrl.clone();
  destination.pathname = `/${resolved.tenant}${resolved.path === "/" ? "" : resolved.path}`;
  return NextResponse.rewrite(destination, { request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/((?!api|_next|favicon.ico).*)"],
};
