import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getHostEnvironment } from "@/lib/env";
import { resolveTenantRequest } from "@/lib/tenant/routing";

export function proxy(request: NextRequest) {
  const resolved = resolveTenantRequest(
    request.headers.get("host") ?? "",
    request.nextUrl.pathname,
    getHostEnvironment().rootDomain,
  );

  if (!resolved || resolved.source === "path") return NextResponse.next();

  const destination = request.nextUrl.clone();
  destination.pathname = `/${resolved.tenant}${resolved.path === "/" ? "" : resolved.path}`;
  return NextResponse.rewrite(destination);
}

export const config = {
  matcher: ["/((?!api|_next|favicon.ico).*)"],
};
