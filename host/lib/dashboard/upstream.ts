import "server-only";

import { getHostEnvironment } from "@/lib/env";
import { normalizeDashboardMediaUrls } from "@/lib/dashboard/media";

export type DashboardUpstreamRequest = {
  endpoint: string;
  accessToken: string;
  method?: string;
  body?: BodyInit;
  contentType?: string | null;
  signal?: AbortSignal;
};

export async function requestDashboardUpstream({
  endpoint,
  accessToken,
  method = "GET",
  body,
  contentType,
  signal,
}: DashboardUpstreamRequest): Promise<Response> {
  const environment = getHostEnvironment();
  const headers: Record<string, string> = {
    Accept: "application/json",
    Authorization: `Bearer ${accessToken}`,
  };
  if (contentType) headers["Content-Type"] = contentType;
  return fetch(`${environment.cmsUrl}${endpoint}`, { method, headers, body, signal, cache: "no-store" });
}

export async function readDashboardUpstreamJson<T>(response: Response): Promise<T> {
  const environment = getHostEnvironment();
  const payload = await response.json();
  return normalizeDashboardMediaUrls(payload, environment.cmsUrl) as T;
}
