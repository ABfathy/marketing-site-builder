import { NextResponse } from "next/server";
import { acceptInvitationWithStrapi } from "@/lib/auth/strapi";
import { writeDashboardSession } from "@/lib/auth/session";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const token = typeof input.token === "string" ? input.token.trim() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const passwordConfirmation = typeof input.passwordConfirmation === "string" ? input.passwordConfirmation : "";
  const username = typeof input.username === "string" ? input.username.trim() : undefined;
  try {
    const result = await acceptInvitationWithStrapi({ token, password, passwordConfirmation, username });
    await writeDashboardSession(result.session);
    return NextResponse.json({ data: { user: result.user } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to accept invitation." }, { status: 400 });
  }
}
