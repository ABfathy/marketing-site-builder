import { Breadcrumb } from "@/components/ui/breadcrumb";
import { DashboardGridSkeleton } from "@/components/dashboard/dashboard-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { TextShimmer } from "@/components/motion/text-shimmer";

export default function OrganizationsLoading() {
  return <div className="flex-1 py-10 sm:py-14"><Breadcrumb items={[{ label: "Overview", href: "/" }, { label: "Organizations" }]} /><div className="mt-8"><TextShimmer as="p" className="text-[10px] font-bold uppercase tracking-[0.2em]">Loading organizations…</TextShimmer><Skeleton className="mt-4 h-10 w-64" /><Skeleton className="mt-3 h-4 w-full max-w-xl" /></div><div className="mt-8"><DashboardGridSkeleton /></div></div>;
}
