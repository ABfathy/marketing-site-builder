import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { DashboardSession } from "./types";

export const DASHBOARD_SESSION_COOKIE = "marketing_dashboard_session";
export const STRAPI_REFRESH_COOKIE = "strapi_up_refresh";

function sessionKey(): Buffer {
  const configured = process.env.DASHBOARD_SESSION_SECRET?.trim();
  if (!configured && process.env.NODE_ENV === "production") {
    throw new Error("DASHBOARD_SESSION_SECRET is required in production.");
  }
  return createHash("sha256")
    .update(configured || "local-development-dashboard-session-secret")
    .digest();
}

function encode(value: Buffer): string {
  return value.toString("base64url");
}

function decode(value: string): Buffer {
  return Buffer.from(value, "base64url");
}

export function sealDashboardSession(session: DashboardSession): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sessionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(session), "utf8"), cipher.final()]);
  return [encode(iv), encode(cipher.getAuthTag()), encode(encrypted)].join(".");
}

export function unsealDashboardSession(value: string | undefined): DashboardSession | null {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 3) return null;

  try {
    const decipher = createDecipheriv("aes-256-gcm", sessionKey(), decode(parts[0]));
    decipher.setAuthTag(decode(parts[1]));
    const plaintext = Buffer.concat([decipher.update(decode(parts[2])), decipher.final()]).toString("utf8");
    const parsed = JSON.parse(plaintext) as Partial<DashboardSession>;
    if (
      typeof parsed.accessToken !== "string" ||
      typeof parsed.refreshToken !== "string" ||
      typeof parsed.accessExpiresAt !== "number"
    ) return null;
    return parsed as DashboardSession;
  } catch {
    return null;
  }
}

export async function readDashboardSession(): Promise<DashboardSession | null> {
  const store = await cookies();
  return unsealDashboardSession(store.get(DASHBOARD_SESSION_COOKIE)?.value);
}

export async function writeDashboardSession(session: DashboardSession): Promise<void> {
  const store = await cookies();
  store.set(DASHBOARD_SESSION_COOKIE, sealDashboardSession(session), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearDashboardSession(): Promise<void> {
  const store = await cookies();
  store.delete(DASHBOARD_SESSION_COOKIE);
}

export function refreshCookieHeader(refreshToken: string): string {
  return `${STRAPI_REFRESH_COOKIE}=${encodeURIComponent(refreshToken)}`;
}

export function parseRefreshCookie(response: Response): string | null {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] };
  const setCookies = headers.getSetCookie?.() ?? [];
  const raw = setCookies.join(",") || response.headers.get("set-cookie") || "";
  const match = raw.match(new RegExp(`${STRAPI_REFRESH_COOKIE}=([^;]+)`));
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}
