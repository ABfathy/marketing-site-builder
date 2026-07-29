import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { getDeliveryCacheTags } from "@/lib/cms/client";

type RevalidationPayload = {
  siteSlug?: unknown;
  path?: unknown;
  locale?: unknown;
};

function authorized(request: Request): boolean {
  const configured = process.env.REVALIDATE_SECRET?.trim();
  if (!configured) return false;
  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  const header = request.headers.get("x-revalidate-secret")?.trim();
  return bearer === configured || header === configured;
}

export async function POST(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  let payload: RevalidationPayload;
  try {
    payload = (await request.json()) as RevalidationPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const siteSlug = typeof payload.siteSlug === "string" ? payload.siteSlug.trim() : "";
  const path = typeof payload.path === "string" ? payload.path : "/";
  const locale = payload.locale === "ar" ? "ar" : "en";
  if (!siteSlug || siteSlug.length > 160 || path.length > 500) {
    return NextResponse.json({ error: "siteSlug and path are required." }, { status: 400 });
  }

  for (const tag of getDeliveryCacheTags(siteSlug, path, locale)) revalidateTag(tag, "max");
  return NextResponse.json({ revalidated: true, siteSlug, path, locale });
}

export function GET() {
  return NextResponse.json({ error: "Method not allowed." }, { status: 405, headers: { Allow: "POST" } });
}
