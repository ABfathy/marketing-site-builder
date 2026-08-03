import { NextResponse } from "next/server";
import { getHostEnvironment } from "@/lib/env";
import { refreshStrapiSession } from "@/lib/auth/strapi";
import { clearDashboardSession, readDashboardSession, writeDashboardSession } from "@/lib/auth/session";
import { dashboardResponseHeaders } from "@/lib/dashboard/response";

function originAllowed(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const requestUrl = new URL(request.url);
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const expectedHost = forwardedHost || request.headers.get("host") || requestUrl.host;
    const expectedProtocol = forwardedProto ? `${forwardedProto}:` : requestUrl.protocol;
    const originUrl = new URL(origin);
    return originUrl.host === expectedHost && originUrl.protocol === expectedProtocol;
  } catch {
    return false;
  }
}

function normalizeMediaUrls<T>(value: T, baseUrl: string): T {
  if (Array.isArray(value)) return value.map((entry) => normalizeMediaUrls(entry, baseUrl)) as T;
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  return Object.fromEntries(Object.entries(record).map(([key, entry]) => {
    if (key === "url" && typeof entry === "string" && entry.startsWith("/")) return [key, `${baseUrl}${entry}`];
    return [key, normalizeMediaUrls(entry, baseUrl)];
  })) as T;
}

async function responseFromUpstream(response: Response, cmsUrl: string): Promise<NextResponse> {
  const contentType = response.headers.get("content-type");
  const headers = dashboardResponseHeaders(contentType);

  if (contentType?.includes("application/json")) {
    const payload = await response.json().catch(() => null);
    return NextResponse.json(normalizeMediaUrls(payload, cmsUrl), { status: response.status, headers });
  }

  return new NextResponse(await response.arrayBuffer(), { status: response.status, headers });
}

async function handle(request: Request, context: { params: Promise<{ path: string[] }> }) {
  if (request.method !== "GET" && !originAllowed(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403, headers: dashboardResponseHeaders() },
    );
  }
  const session = await readDashboardSession();
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: dashboardResponseHeaders() },
    );
  }

  const { path } = await context.params;
  const query = new URL(request.url).search;
  const endpoint = `/api/dashboard/${path.map((part) => encodeURIComponent(part)).join("/")}${query}`;
  const environment = getHostEnvironment();
  const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer();
  const headers: Record<string, string> = { Accept: "application/json", Authorization: `Bearer ${session.accessToken}` };
  const contentType = request.headers.get("content-type");
  if (contentType) headers["Content-Type"] = contentType;

  let upstream = await fetch(`${environment.cmsUrl}${endpoint}`, { method: request.method, headers, body, cache: "no-store" });
  if (upstream.status === 401) {
    const refreshed = await refreshStrapiSession(session);
    if (!refreshed) {
      await clearDashboardSession();
      return NextResponse.json(
        { error: "Session expired." },
        { status: 401, headers: dashboardResponseHeaders() },
      );
    }
    await writeDashboardSession(refreshed);
    upstream = await fetch(`${environment.cmsUrl}${endpoint}`, {
      method: request.method,
      headers: { ...headers, Authorization: `Bearer ${refreshed.accessToken}` },
      body,
      cache: "no-store",
    });
  }
  return responseFromUpstream(upstream, environment.cmsUrl);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
