import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getHostEnvironment } from "@/lib/env";
import { EDITOR_ROUTE_HEADER, isEditorRoutePath } from "@/lib/dashboard/routing";
import {
  DEFAULT_LOCALE,
  LOCALE_PREFERENCE_COOKIE,
  SITE_LOCALE_HEADER,
  isSiteLocale,
  localeFromAcceptLanguage,
  localeFromPathname,
  pathnameWithLocale,
} from "@/lib/site/locale";
import { getTenantHomeRedirectPath, resolveTenantRequest, SITE_HOME_HEADER } from "@/lib/tenant/routing";

export function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete(SITE_HOME_HEADER);
  if (isEditorRoutePath(request.nextUrl.pathname)) requestHeaders.set(EDITOR_ROUTE_HEADER, "true");

  const resolved = resolveTenantRequest(
    request.headers.get("host") ?? "",
    request.nextUrl.pathname,
    getHostEnvironment().rootDomain,
  );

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

  const cookieLocale = request.cookies.get(LOCALE_PREFERENCE_COOKIE)?.value;
  const preferredLocale = isSiteLocale(cookieLocale)
    ? cookieLocale
    : localeFromAcceptLanguage(request.headers.get("accept-language"));
  if (!requestedLocale.explicit && preferredLocale !== DEFAULT_LOCALE) {
    const destination = request.nextUrl.clone();
    destination.pathname = pathnameWithLocale(request.nextUrl.pathname, resolved.tenant, preferredLocale);
    return NextResponse.redirect(destination);
  }

  requestHeaders.set(SITE_LOCALE_HEADER, requestedLocale.explicit ? requestedLocale.locale : preferredLocale);

  const siteHomePath = getTenantHomeRedirectPath(request.nextUrl.pathname, resolved);
  if (siteHomePath) requestHeaders.set(SITE_HOME_HEADER, siteHomePath);

  if (resolved.source === "path") return NextResponse.next({ request: { headers: requestHeaders } });

  const destination = request.nextUrl.clone();
  destination.pathname = `/${resolved.tenant}${resolved.path === "/" ? "" : resolved.path}`;
  return NextResponse.rewrite(destination, { request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/((?!api|_next|favicon.ico).*)"],
};
