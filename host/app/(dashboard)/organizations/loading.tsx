import { Breadcrumb } from '@/components/ui/breadcrumb'
import {
  DashboardLoadingFrame,
  DashboardWorkspaceSkeleton,
} from '@/components/dashboard/overview/dashboard-skeletons'
import { Skeleton } from '@/components/ui/skeleton'
import { TextShimmer } from '@/components/motion/text-shimmer'

export default function OrganizationsLoading() {
  return (
    <DashboardLoadingFrame label="Loading organizations">
      <Breadcrumb items={[{ label: 'Overview', href: '/organizations' }]} />
      <div className="mt-8">
        <TextShimmer
          as="p"
          className="text-[10px] font-bold uppercase tracking-[0.2em]"
        >
          Loading organizations…
        </TextShimmer>
        <Skeleton className="mt-4 h-10 w-72" />
        <Skeleton className="mt-3 h-4 w-full max-w-xl" />
      </div>
      <div className="mt-8">
        <DashboardWorkspaceSkeleton />
      </div>
    </DashboardLoadingFrame>
  )
}
