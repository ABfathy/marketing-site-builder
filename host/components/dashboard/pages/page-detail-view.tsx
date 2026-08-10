import { PageDetailWorkspace } from '@/components/dashboard/pages/page-detail-workspace'
import { SitePage } from '@/components/site/site-page'
import { sectionLabel } from '@/lib/dashboard/editor/section-config'
import type { DashboardPageRender, DashboardPageSummary } from '@/lib/dashboard/types'

export function PageDetailView({
  siteSlug,
  page,
  render,
  renderStatus,
  publicRootOrigin,
}: {
  siteSlug: string
  page: DashboardPageSummary
  render: DashboardPageRender | null
  renderStatus: 'draft' | 'published' | null
  publicRootOrigin?: string
}) {
  const sectionAnchorPrefix = `dashboard-page-${page.documentId}`
  const sectionItems = render?.page.sections.map((section, index) => ({
    index,
    label: sectionLabel(section.__component),
  })) ?? []

  return (
    <PageDetailWorkspace
      siteSlug={siteSlug}
      page={page}
      render={render}
      renderStatus={renderStatus}
      sectionItems={sectionItems}
      sectionAnchorPrefix={sectionAnchorPrefix}
      publicRootOrigin={publicRootOrigin}
    >
      {render ? <SitePage data={render} preview sectionAnchorPrefix={sectionAnchorPrefix} /> : null}
    </PageDetailWorkspace>
  )
}
