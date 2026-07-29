import { NextResponse } from "next/server";
import { refreshStrapiSession } from "@/lib/auth/strapi";
import { clearDashboardSession, readDashboardSession, writeDashboardSession } from "@/lib/auth/session";

function safeReturnTo(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/organizations";
}

export async function GET(request: Request) {
  const session = await readDashboardSession();
  const refreshed = session ? await refreshStrapiSession(session) : null;
  if (!refreshed) {
    await clearDashboardSession();
    return NextResponse.redirect(new URL(`/login?returnTo=${encodeURIComponent(safeReturnTo(new URL(request.url).searchParams.get("returnTo")))}`, request.url));
  }
  await writeDashboardSession(refreshed);
  return NextResponse.redirect(new URL(safeReturnTo(new URL(request.url).searchParams.get("returnTo")), request.url));
}

export async function POST() {
  const session = await readDashboardSession();
  const refreshed = session ? await refreshStrapiSession(session) : null;
  if (!refreshed) {
    await clearDashboardSession();
    return NextResponse.json({ error: "Session expired." }, { status: 401 });
  }
  await writeDashboardSession(refreshed);
  return NextResponse.json({ data: { ok: true } });
}
