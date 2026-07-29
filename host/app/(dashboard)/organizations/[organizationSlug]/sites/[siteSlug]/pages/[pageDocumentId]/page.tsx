import { notFound, redirect } from "next/navigation";
import { PageDetailView } from "@/components/dashboard/page-detail-view";
import { getDashboardPage, getDashboardPageRender } from "@/lib/dashboard/client";

export default async function DashboardPageDetail({ params }: { params: Promise<{ organizationSlug: string; siteSlug: string; pageDocumentId: string }> }) {
  const { organizationSlug, siteSlug, pageDocumentId } = await params;
  const page = await getDashboardPage(organizationSlug, siteSlug, pageDocumentId);
  if (!page) notFound();
  if (page.role !== "viewer") redirect(`/organizations/${organizationSlug}/sites/${siteSlug}/pages/${pageDocumentId}/edit`);
  const render = await getDashboardPageRender(organizationSlug, siteSlug, pageDocumentId, "published");
  return <PageDetailView organizationSlug={organizationSlug} siteSlug={siteSlug} page={page} render={render} />;
}
