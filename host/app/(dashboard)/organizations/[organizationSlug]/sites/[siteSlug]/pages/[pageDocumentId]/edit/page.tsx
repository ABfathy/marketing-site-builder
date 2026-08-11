import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { PageEditor } from "@/components/dashboard/editor/page-editor";
import { getDashboardPage, getDashboardPageEditor, getDashboardPageRender } from "@/lib/dashboard/client";
import { publicRootOriginFromHeaders } from "@/lib/site/public-url";
import type { DashboardPageParams } from "@/lib/dashboard/types";
import { isDashboardAiEnabled } from "@/lib/dashboard/ai/environment";

export default async function PageEditorRoute({ params }: { params: Promise<DashboardPageParams> }) {
  const { organizationSlug, siteSlug, pageDocumentId } = await params;
  const page = await getDashboardPage(organizationSlug, siteSlug, pageDocumentId);
  if (!page || page.role === "viewer") notFound();
  const [editor, draftRender] = await Promise.all([
    getDashboardPageEditor(organizationSlug, siteSlug, pageDocumentId, "en"),
    getDashboardPageRender(organizationSlug, siteSlug, pageDocumentId, "draft", "en"),
  ]);
  if (!editor) notFound();
  return <PageEditor organizationSlug={organizationSlug} siteSlug={siteSlug} editor={editor} draftRender={draftRender} hasPublished={page.hasPublished} publicRootOrigin={publicRootOriginFromHeaders(await headers())} aiEnabled={isDashboardAiEnabled()} />;
}
