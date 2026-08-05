import type {
  CmsDashboardSite,
  CmsImage,
  CmsOrganization,
  CmsSite,
  DeliveryData,
} from "@/lib/cms/types";
import type { StrapiUser } from "@/lib/auth/types";
import type { SiteLocale } from "@/lib/site/locale";

export type DashboardRole = "owner" | "admin" | "editor" | "viewer";

export type DashboardUser = StrapiUser;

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
  site?: { slug: string; domain?: string | null };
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

export type DashboardThemeMode = "dark" | "light";

export type DashboardOrganizationParams = {
  organizationSlug: string;
};

export type DashboardSiteParams = DashboardOrganizationParams & {
  siteSlug: string;
};

export type DashboardPageParams = DashboardSiteParams & {
  pageDocumentId: string;
};

export type DashboardApiContext = {
  params: Promise<{ path: string[] }>;
};
