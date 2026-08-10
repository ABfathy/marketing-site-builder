import type {
  CmsDashboardSite,
  CmsImage,
  CmsOrganization,
  CmsSite,
  DeliveryData,
  PageSection,
} from "@/lib/cms/types";
import type { StrapiUser } from "@/lib/auth/types";
import type { SiteLocale } from "@/lib/site/locale";

export type DashboardRole = "owner" | "admin" | "editor" | "viewer";

export type DashboardUser = StrapiUser;

export type DashboardEditLock = {
  lockId: string;
  resourceType: "page" | "site";
  resourceDocumentId: string;
  locale: SiteLocale;
  regionKey: string;
  /** Present only for the current user's owned lease. */
  leaseToken?: string;
  ownerUserId: number;
  ownerName: string;
  lastSeenAt: string;
  expiresAt: string;
  owned?: boolean;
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
  editRevision?: number;
  updatedAt?: string | null;
  publishedAt?: string | null;
  status: "draft-only" | "published" | "draft-and-published";
  hasDraft: boolean;
  hasPublished: boolean;
  schedule?: DashboardPageSchedule | null;
  role?: DashboardRole;
  site?: { slug: string; domain?: string | null };
};

export type DashboardSeoDraft = {
  metaTitle?: string | null;
  metaDescription?: string | null;
  shareImage?: CmsImage | null;
};

export type DashboardSectionDraft = PageSection extends infer Section
  ? Section extends { __component: infer Component }
    ? Partial<Omit<Section, "__component">> & { __component: Component }
    : never
  : never;

export type DashboardPageEditor = {
  documentId: string;
  currentUserId: number;
  title: string;
  path: string;
  pageType?: string;
  editRevision?: number;
  regionVersions?: Record<string, string>;
  locale?: SiteLocale;
  seo?: DashboardSeoDraft | null;
  sections: DashboardSectionDraft[];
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
