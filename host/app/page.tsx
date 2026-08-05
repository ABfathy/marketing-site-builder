import { DashboardActionCard } from '@/components/dashboard/overview/dashboard-action-card'
import { PublicCatalogShell } from '@/components/dashboard/shell/public-catalog-shell'
import { ChromaticTextReveal } from '@/components/motion/dia-text-animation'
import { getStrapiAdminUrl } from '@/lib/cms/client'

const HOMEPAGE_WORDS = ['organizations.', 'sites.', 'pages.']

export default function PublicLandingPage() {
  return (
    <PublicCatalogShell>
      <div className="flex flex-1 items-center justify-center py-7 sm:py-11">
        <section className="w-full max-w-[630px] rounded-[24px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-6 shadow-[var(--dashboard-shadow-lg)] sm:p-7">
          <div className="max-w-xl">
            <h1 className="mt-3.5 max-w-[18ch] text-balance text-[2.15rem] font-bold leading-[1.04] tracking-[-0.06em] text-[var(--dashboard-fg)] sm:text-[2.7rem] sm:leading-[1.02]">
              <span className="block">Manage published</span>
              <span className="mt-1 block leading-[1.08]">
                <ChromaticTextReveal
                  prefix=""
                  words={HOMEPAGE_WORDS}
                  startOnView={false}
                />
              </span>
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-6 text-[var(--dashboard-muted-strong)]">
              Browse public organizations and sites without signing in. Sign in
              only when you need private dashboard tools for drafts, members,
              and publishing.
            </p>
          </div>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <DashboardActionCard
              href="/organizations"
              icon="building"
              label="View Organizations"
              description="Browse organizations and open any published site."
            />
            <DashboardActionCard
              href={getStrapiAdminUrl()}
              icon="panel"
              external
              label="Strapi Admin Dashboard"
              description="Open the CMS editing surface."
            />
          </div>
        </section>
      </div>
    </PublicCatalogShell>
  )
}
