import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { readDashboardSession } from "@/lib/auth/session";
import { getStrapiUser } from "@/lib/auth/strapi";
import { readDashboardUpstreamJson, requestDashboardUpstream } from "@/lib/dashboard/upstream";
import type { SiteLocale } from "@/lib/site/locale";
import type {
  DashboardOrganization,
  DashboardOrganizationDetail,
  DashboardPageEditor,
  DashboardPageRender,
  DashboardPageSummary,
  DashboardMember,
  DashboardUser,
} from "@/lib/dashboard/types";
import { isDashboardPageEditor } from "@/lib/dashboard/validate-response";

type DashboardResponse<T> = { data: T; meta?: Record<string, unknown> };

async function dashboardFetch<T>(endpoint: string, returnTo: string): Promise<T | null> {
  const session = await readDashboardSession();
  if (!session) redirect(`/login?returnTo=${encodeURIComponent(returnTo)}`);
  if (session.accessExpiresAt <= Date.now()) redirect(`/api/auth/refresh?returnTo=${encodeURIComponent(returnTo)}`);

  const response = await requestDashboardUpstream({ endpoint, accessToken: session.accessToken });
  if (response.status === 401) redirect(`/api/auth/refresh?returnTo=${encodeURIComponent(returnTo)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Dashboard data is unavailable.");
  const payload = await readDashboardUpstreamJson<DashboardResponse<T>>(response);
  return payload.data;
}

export const getOptionalDashboardUser = cache(async (returnTo = "/organizations"): Promise<DashboardUser | null> => {
  const session = await readDashboardSession();
  if (!session) return null;
  if (session.accessExpiresAt <= Date.now()) redirect(`/api/auth/refresh?returnTo=${encodeURIComponent(returnTo)}`);
  const user = await getStrapiUser(session);
  if (user) return user;
  // A token can be revoked before its exp claim. Route the request through
  // the refresh handler so the refresh family is checked and the host cookie
  // is cleared instead of silently rendering an anonymous dashboard shell.
  redirect(`/api/auth/refresh?returnTo=${encodeURIComponent(returnTo)}`);
});

export async function getDashboardOrganizations(): Promise<DashboardOrganization[]> {
  return (await dashboardFetch<DashboardOrganization[]>("/api/dashboard/organizations", "/organizations")) ?? [];
}

export async function getDashboardOrganization(organizationSlug: string): Promise<DashboardOrganizationDetail | null> {
  return dashboardFetch<DashboardOrganizationDetail>(
    `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}`,
    `/organizations/${organizationSlug}`,
  );
}

export async function getDashboardPages(organizationSlug: string, siteSlug: string): Promise<DashboardPageSummary[]> {
  return (await dashboardFetch<DashboardPageSummary[]>(
    `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages`,
    `/organizations/${organizationSlug}/sites/${siteSlug}/pages`,
  )) ?? [];
}

export async function getDashboardPage(organizationSlug: string, siteSlug: string, pageDocumentId: string): Promise<DashboardPageSummary | null> {
  return dashboardFetch<DashboardPageSummary>(
    `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(pageDocumentId)}`,
    `/organizations/${organizationSlug}/sites/${siteSlug}/pages/${pageDocumentId}`,
  );
}

export async function getDashboardPageRender(
  organizationSlug: string,
  siteSlug: string,
  pageDocumentId: string,
  status: "draft" | "published",
  locale: SiteLocale = "en",
): Promise<DashboardPageRender | null> {
  const data = await dashboardFetch<DashboardPageRender>(
    `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(pageDocumentId)}/render?status=${status}&locale=${locale}`,
    `/organizations/${organizationSlug}/sites/${siteSlug}/pages/${pageDocumentId}?view=${status}&locale=${locale}`,
  );
  return data;
}

export async function getDashboardPageEditor(organizationSlug: string, siteSlug: string, pageDocumentId: string, locale: SiteLocale = "en"): Promise<DashboardPageEditor | null> {
  const data = await dashboardFetch<unknown>(
    `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(pageDocumentId)}/editor?locale=${locale}`,
    `/organizations/${organizationSlug}/sites/${siteSlug}/pages/${pageDocumentId}/edit?locale=${locale}`,
  );
  if (data === null) return null;
  if (!isDashboardPageEditor(data)) throw new Error("Dashboard editor returned an invalid payload.");
  return data;
}

export async function getDashboardMembers(organizationSlug: string): Promise<DashboardMember[]> {
  return (await dashboardFetch<DashboardMember[]>(
    `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/members`,
    `/organizations/${organizationSlug}/sites`,
  )) ?? [];
}
