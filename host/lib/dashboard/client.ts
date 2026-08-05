import { cache } from "react";
import { redirect } from "next/navigation";
import { getHostEnvironment } from "@/lib/env";
import { readDashboardSession } from "@/lib/auth/session";
import { getStrapiUser } from "@/lib/auth/strapi";
import { normalizeDashboardMediaUrls } from "@/lib/dashboard/media";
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

type DashboardResponse<T> = { data: T; meta?: Record<string, unknown> };

async function dashboardFetch<T>(endpoint: string, returnTo: string): Promise<T | null> {
  const session = await readDashboardSession();
  if (!session) redirect(`/login?returnTo=${encodeURIComponent(returnTo)}`);
  if (session.accessExpiresAt <= Date.now()) redirect(`/api/auth/refresh?returnTo=${encodeURIComponent(returnTo)}`);

  const environment = getHostEnvironment();
  const response = await fetch(`${environment.cmsUrl}${endpoint}`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${session.accessToken}` },
    cache: "no-store",
  });
  if (response.status === 401) redirect(`/api/auth/refresh?returnTo=${encodeURIComponent(returnTo)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Dashboard data is unavailable.");
  const payload = (await response.json()) as DashboardResponse<T>;
  return normalizeDashboardMediaUrls(payload.data, environment.cmsUrl);
}

export const getOptionalDashboardUser = cache(async (): Promise<DashboardUser | null> => {
  const session = await readDashboardSession();
  if (!session) return null;
  if (session.accessExpiresAt <= Date.now()) return null;
  const user = await getStrapiUser(session);
  return user;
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
  return dashboardFetch<DashboardPageEditor>(
    `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/pages/${encodeURIComponent(pageDocumentId)}/editor?locale=${locale}`,
    `/organizations/${organizationSlug}/sites/${siteSlug}/pages/${pageDocumentId}/edit?locale=${locale}`,
  );
}

export async function getDashboardMembers(organizationSlug: string): Promise<DashboardMember[]> {
  return (await dashboardFetch<DashboardMember[]>(
    `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/members`,
    `/organizations/${organizationSlug}/sites`,
  )) ?? [];
}
