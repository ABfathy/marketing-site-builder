import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getHostEnvironment } from "@/lib/env";
import { LOCALE_PREFERENCE_COOKIE, isSiteLocale, localeFromPathname, pathnameWithLocale } from "@/lib/site/locale";
import { getTenantHomePath, resolveTenantRequest, SITE_HOME_HEADER } from "@/lib/tenant/routing";

export function proxy(request: NextRequest) {
  const resolved = resolveTenantRequest(
    request.headers.get("host") ?? "",
    request.nextUrl.pathname,
    getHostEnvironment().rootDomain,
  );

  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete(SITE_HOME_HEADER);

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

  const preferredLocale = request.cookies.get(LOCALE_PREFERENCE_COOKIE)?.value;
  if (!requestedLocale.explicit && isSiteLocale(preferredLocale) && preferredLocale !== "en") {
    const destination = request.nextUrl.clone();
    destination.pathname = pathnameWithLocale(request.nextUrl.pathname, resolved.tenant, preferredLocale);
    return NextResponse.redirect(destination);
  }

  const siteHomePath = getTenantHomePath(resolved);
  if (siteHomePath) requestHeaders.set(SITE_HOME_HEADER, siteHomePath);

  if (resolved.source === "path") return NextResponse.next({ request: { headers: requestHeaders } });

  const destination = request.nextUrl.clone();
  destination.pathname = `/${resolved.tenant}${resolved.path === "/" ? "" : resolved.path}`;
  return NextResponse.rewrite(destination, { request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/((?!api|_next|favicon.ico).*)"],
};
