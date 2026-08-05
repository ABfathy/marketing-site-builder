import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { PageDetailView } from "@/components/dashboard/pages/page-detail-view";
import { getDashboardPage, getDashboardPageRender } from "@/lib/dashboard/client";
import { dashboardPagePath } from "@/lib/dashboard/routing";
import { publicRootOriginFromHeaders } from "@/lib/site/public-url";
import type { DashboardPageParams } from "@/lib/dashboard/types";

export default async function DashboardPageDetail({ params }: { params: Promise<DashboardPageParams> }) {
  const { organizationSlug, siteSlug, pageDocumentId } = await params;
  const page = await getDashboardPage(organizationSlug, siteSlug, pageDocumentId);
  if (!page) notFound();
  if (page.role !== "viewer" && page.hasDraft) {
    redirect(dashboardPagePath({ organizationSlug, siteSlug, pageDocumentId, role: page.role, hasDraft: page.hasDraft }));
  }
  const render = page.hasPublished
    ? await getDashboardPageRender(organizationSlug, siteSlug, pageDocumentId, "published")
    : null;
  return <PageDetailView organizationSlug={organizationSlug} siteSlug={siteSlug} page={page} render={render} publicRootOrigin={publicRootOriginFromHeaders(await headers())} />;
}
