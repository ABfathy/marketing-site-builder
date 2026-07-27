import { Skeleton } from "@/components/ui/skeleton";
import { TextShimmer } from "@/components/motion/text-shimmer";

export function DashboardLandingSkeleton() {
  return <div className="mx-auto my-auto w-full max-w-[700px] rounded-[24px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-6 shadow-[var(--dashboard-shadow-lg)] sm:p-8"><TextShimmer as="p" className="text-[10px] font-bold uppercase tracking-[0.22em]">Loading dashboard…</TextShimmer><Skeleton className="mt-4 h-12 w-3/4" /><Skeleton className="mt-4 h-4 w-2/3" /><div className="mt-8 grid gap-3 sm:grid-cols-2"><Skeleton className="h-40 rounded-[20px]" /><Skeleton className="h-40 rounded-[20px]" /></div></div>;
}

export function DashboardGridSkeleton({ count = 6 }: { count?: number }) {
  return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: count }, (_, index) => <div key={index} className="rounded-[24px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-6"><Skeleton className="size-12 rounded-2xl" /><Skeleton className="mt-8 h-5 w-2/3" /><Skeleton className="mt-3 h-4 w-full" /><Skeleton className="mt-2 h-4 w-4/5" /><Skeleton className="mt-8 h-px w-full" /></div>)}</div>;
}

export function SiteGridSkeleton({ count = 3 }: { count?: number }) {
  return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: count }, (_, index) => <div key={index} className="overflow-hidden rounded-[24px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)]"><Skeleton className="h-48 rounded-none" /><div className="p-5"><Skeleton className="h-5 w-2/3" /><Skeleton className="mt-3 h-4 w-full" /><Skeleton className="mt-2 h-4 w-4/5" /><Skeleton className="mt-5 h-px w-full" /></div></div>)}</div>;
}
