import { getHostEnvironment } from "@/lib/env";
import type { DashboardSession } from "./session";
import { parseRefreshCookie, refreshCookieHeader } from "./session";

export type StrapiUser = {
  id: number;
  documentId?: string;
  username: string;
  email: string;
};

type AuthResult = {
  session: DashboardSession;
  user: StrapiUser;
};

type JsonRecord = Record<string, unknown>;

function authUrl(path: string): string {
  return `${getHostEnvironment().cmsUrl}${path}`;
}

async function jsonResponse(response: Response): Promise<JsonRecord | null> {
  try {
    const value: unknown = await response.json();
    return value && typeof value === "object" ? value as JsonRecord : null;
  } catch {
    return null;
  }
}

function userFromPayload(payload: JsonRecord | null): StrapiUser | null {
  const user = payload?.user;
  const record = user && typeof user === "object"
    ? user as Record<string, unknown>
    : payload;
  if (!record) return null;
  if (typeof record.id !== "number" || typeof record.email !== "string") return null;
  return {
    id: record.id,
    documentId: typeof record.documentId === "string" ? record.documentId : undefined,
    username: typeof record.username === "string" ? record.username : record.email,
    email: record.email,
  };
}

function nestedData(payload: JsonRecord | null): JsonRecord | null {
  const data = payload?.data;
  return data && typeof data === "object" ? data as JsonRecord : null;
}

function accessExpiry(accessToken: string): number {
  try {
    const payload = accessToken.split(".")[1];
    if (payload) {
      const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: unknown };
      if (typeof decoded.exp === "number" && Number.isFinite(decoded.exp)) return decoded.exp * 1000 - 30_000;
    }
  } catch {
    // Fall back to a short local lifetime for non-JWT test or proxy tokens.
  }
  return Date.now() + 9 * 60 * 1000;
}

function sessionFromPayload(payload: JsonRecord | null, response: Response, previousRefresh?: string): DashboardSession | null {
  const data = nestedData(payload);
  const accessToken = [payload?.jwt, data?.jwt, payload?.accessToken, data?.accessToken].find((value): value is string => typeof value === "string") ?? null;
  const refreshToken = [payload?.refreshToken, data?.refreshToken].find((value): value is string => typeof value === "string")
    ?? parseRefreshCookie(response)
    ?? previousRefresh
    ?? null;
  if (!accessToken || !refreshToken) return null;
  return {
    accessToken,
    refreshToken,
    accessExpiresAt: accessExpiry(accessToken),
  };
}

export async function loginWithStrapi(identifier: string, password: string): Promise<AuthResult> {
  const response = await fetch(authUrl("/api/auth/local"), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ identifier, password }),
    cache: "no-store",
  });
  const payload = await jsonResponse(response);
  const errorPayload = payload?.error;
  const errorMessage = errorPayload && typeof errorPayload === "object" && typeof (errorPayload as Record<string, unknown>).message === "string"
    ? (errorPayload as Record<string, unknown>).message as string
    : "Invalid email or password.";
  if (!response.ok) throw new Error(errorMessage);
  const session = sessionFromPayload(payload, response);
  const user = userFromPayload(payload);
  if (!session || !user) throw new Error("The CMS returned an invalid authentication response.");
  return { session, user };
}

export async function refreshStrapiSession(session: DashboardSession): Promise<DashboardSession | null> {
  const response = await fetch(authUrl("/api/auth/refresh"), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", Cookie: refreshCookieHeader(session.refreshToken) },
    body: JSON.stringify({}),
    cache: "no-store",
  });
  const payload = await jsonResponse(response);
  if (!response.ok) return null;
  return sessionFromPayload(payload, response, session.refreshToken);
}

export async function getStrapiUser(session: DashboardSession): Promise<StrapiUser | null> {
  const response = await fetch(authUrl("/api/users/me"), {
    headers: { Accept: "application/json", Authorization: `Bearer ${session.accessToken}` },
    cache: "no-store",
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("The CMS is unavailable while resolving the dashboard session.");
  return userFromPayload(await jsonResponse(response));
}

export async function logoutFromStrapi(session: DashboardSession): Promise<void> {
  await fetch(authUrl("/api/auth/logout"), {
    method: "POST",
    headers: { Accept: "application/json", Authorization: `Bearer ${session.accessToken}`, Cookie: refreshCookieHeader(session.refreshToken) },
    body: JSON.stringify({}),
    cache: "no-store",
  }).catch(() => undefined);
}

export async function acceptInvitationWithStrapi(input: { token: string; password: string; passwordConfirmation: string; username?: string }): Promise<AuthResult> {
  const response = await fetch(authUrl("/api/dashboard/invitations/accept"), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(input),
    cache: "no-store",
  });
  const payload = await jsonResponse(response);
  const data = payload?.data;
  const dataRecord = data && typeof data === "object" ? data as Record<string, unknown> : null;
  if (!response.ok) {
    const errorValue = payload?.error;
    const message = errorValue && typeof errorValue === "object" && typeof (errorValue as Record<string, unknown>).message === "string"
      ? (errorValue as Record<string, unknown>).message as string
      : "Unable to accept invitation.";
    throw new Error(message);
  }
  const session = sessionFromPayload(dataRecord, response);
  const userValue = dataRecord?.user;
  const user = userValue && typeof userValue === "object" ? userFromPayload({ user: userValue }) : null;
  if (!session || !user) throw new Error("The CMS returned an invalid invitation response.");
  return { session, user };
}
