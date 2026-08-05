import { Breadcrumb } from '@/components/ui/breadcrumb'
import { DashboardPageHeader } from '@/components/dashboard/overview/dashboard-page-header'
import { OrganizationCard } from '@/components/dashboard/organizations/dashboard-cards'
import { getOrganizations } from '@/lib/cms/client.server'
import {
  getDashboardOrganizations,
  getOptionalDashboardUser,
} from '@/lib/dashboard/client'

export default async function OrganizationsPage() {
  const user = await getOptionalDashboardUser()
  const organizations = user
    ? await getDashboardOrganizations()
    : await getOrganizations()

  return (
    <div className="flex-1 py-10 sm:py-14">
      <Breadcrumb
        items={[
          { label: 'Overview', href: '/organizations' },
          { label: 'Organizations' },
        ]}
      />
      <div className="mt-8">
        <DashboardPageHeader
          title="Organizations"
          description="Teams and brands connected to your published sites."
          count={organizations.length}
          countLabel="organizations"
        />
      </div>
      {organizations.length ? (
        <section className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {organizations.map((organization) => (
            <OrganizationCard
              key={organization.documentId ?? organization.slug}
              organization={organization}
            />
          ))}
        </section>
      ) : (
        <div className="mt-8 rounded-[24px] border border-dashed border-[var(--dashboard-border-strong)] p-10 text-center">
          <p className="text-sm font-semibold text-[var(--dashboard-fg)]">
            No organizations are assigned to you.
          </p>
          <p className="mt-2 text-sm text-[var(--dashboard-muted)]">
            Ask an organization owner to invite you.
          </p>
        </div>
      )}
    </div>
  )
}
