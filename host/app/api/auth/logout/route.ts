import { NextResponse } from "next/server";
import { logoutFromStrapi } from "@/lib/auth/strapi";
import { clearDashboardSession, readDashboardSession } from "@/lib/auth/session";

export async function POST() {
  const session = await readDashboardSession();
  if (session) await logoutFromStrapi(session);
  await clearDashboardSession();
  return NextResponse.json({ data: { ok: true } });
}
