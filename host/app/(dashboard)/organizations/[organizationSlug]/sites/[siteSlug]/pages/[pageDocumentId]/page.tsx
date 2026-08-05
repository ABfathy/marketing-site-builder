import { notFound, redirect } from "next/navigation";
import { PageDetailView } from "@/components/dashboard/pages/page-detail-view";
import { getDashboardPage, getDashboardPageRender } from "@/lib/dashboard/client";
import { dashboardPagePath } from "@/lib/dashboard/routing";

export default async function DashboardPageDetail({ params }: { params: Promise<{ organizationSlug: string; siteSlug: string; pageDocumentId: string }> }) {
  const { organizationSlug, siteSlug, pageDocumentId } = await params;
  const page = await getDashboardPage(organizationSlug, siteSlug, pageDocumentId);
  if (!page) notFound();
  if (page.role !== "viewer" && page.hasDraft) {
    redirect(dashboardPagePath({ organizationSlug, siteSlug, pageDocumentId, role: page.role, hasDraft: page.hasDraft }));
  }
  const render = page.hasPublished
    ? await getDashboardPageRender(organizationSlug, siteSlug, pageDocumentId, "published")
    : null;
  return <PageDetailView organizationSlug={organizationSlug} siteSlug={siteSlug} page={page} render={render} />;
}
