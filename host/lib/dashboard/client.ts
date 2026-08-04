import { cache } from "react";
import { redirect } from "next/navigation";
import { getHostEnvironment } from "@/lib/env";
import { readDashboardSession } from "@/lib/auth/session";
import { getStrapiUser } from "@/lib/auth/strapi";
import type { CmsDashboardSite, CmsImage, CmsOrganization, CmsSite, DeliveryData } from "@/lib/cms/types";
import type { SiteLocale } from "@/lib/site/locale";

export type DashboardRole = "owner" | "admin" | "editor" | "viewer";

export type DashboardUser = {
  id: number;
  documentId?: string;
  username: string;
  email: string;
};

export type DashboardOrganization = CmsOrganization & {
  memberCount: number;
  role: DashboardRole;
};

export type DashboardOrganizationDetail = {
  organization: DashboardOrganization;
  sites: Array<CmsDashboardSite & { pageCount: number }>;
};

export type DashboardPageSchedule = {
  documentId: string;
  pageDocumentId: string;
  pagePath: string;
  locale: SiteLocale;
  scheduledAt: string;
  timezone: string;
  status: "scheduled" | "processing" | "published" | "cancelled" | "failed";
  attempts: number;
  createdAt?: string | null;
  executedAt?: string | null;
  cancelledAt?: string | null;
  lastError?: string | null;
};

export type DashboardPageSummary = {
  documentId: string;
  title: string;
  path: string;
  pageType?: string;
  updatedAt?: string | null;
  publishedAt?: string | null;
  status: "draft-only" | "published" | "draft-and-published";
  hasDraft: boolean;
  hasPublished: boolean;
  schedule?: DashboardPageSchedule | null;
  role?: DashboardRole;
};

export type DashboardPageEditor = {
  documentId: string;
  title: string;
  path: string;
  pageType?: string;
  locale?: SiteLocale;
  seo?: Record<string, unknown> | null;
  sections: unknown[];
  site?: CmsSite | null;
  schedule?: DashboardPageSchedule | null;
};

export type DashboardSiteEditor = CmsSite & { locale: SiteLocale };

export type DashboardMediaAsset = CmsImage;

export type DashboardMember = {
  documentId: string;
  userDocumentId?: string;
  email: string;
  username?: string;
  role: DashboardRole;
  status: "active" | "revoked";
};

export type DashboardPageRender = DeliveryData;

type DashboardResponse<T> = { data: T; meta?: Record<string, unknown> };

export function normalizeDashboardMediaUrls<T>(value: T, baseUrl: string): T {
  if (Array.isArray(value)) return value.map((entry) => normalizeDashboardMediaUrls(entry, baseUrl)) as T;
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(record).map(([key, entry]) => {
      if (key === "url" && typeof entry === "string" && entry.startsWith("/")) return [key, `${baseUrl}${entry}`];
      return [key, normalizeDashboardMediaUrls(entry, baseUrl)];
    }),
  ) as T;
}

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

export async function requireDashboardUser(returnTo = "/organizations"): Promise<DashboardUser> {
  const session = await readDashboardSession();
  if (!session) redirect(`/login?returnTo=${encodeURIComponent(returnTo)}`);
  if (session.accessExpiresAt <= Date.now()) redirect(`/api/auth/refresh?returnTo=${encodeURIComponent(returnTo)}`);
  const user = await getStrapiUser(session);
  if (!user) redirect(`/api/auth/refresh?returnTo=${encodeURIComponent(returnTo)}`);
  return user;
}

export const getOptionalDashboardUser = cache(async (): Promise<DashboardUser | null> => {
  const session = await readDashboardSession();
  return session ? getStrapiUser(session) : null;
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

export async function getDashboardSiteEditor(organizationSlug: string, siteSlug: string, locale: SiteLocale = "en"): Promise<DashboardSiteEditor | null> {
  return dashboardFetch<DashboardSiteEditor>(
    `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/sites/${encodeURIComponent(siteSlug)}/editor?locale=${locale}`,
    `/organizations/${organizationSlug}/sites/${siteSlug}`,
  );
}

export async function getDashboardMembers(organizationSlug: string): Promise<DashboardMember[]> {
  return (await dashboardFetch<DashboardMember[]>(
    `/api/dashboard/organizations/${encodeURIComponent(organizationSlug)}/members`,
    `/organizations/${organizationSlug}/sites`,
  )) ?? [];
}
