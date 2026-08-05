import { DashboardLoadingFrame, DashboardWorkspaceSkeleton } from "@/components/dashboard/overview/dashboard-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export function DashboardRouteLoading({ label = "Loading workspace" }: { label?: string }) {
  return (
    <DashboardLoadingFrame label={label}>
      <Skeleton className="h-4 w-44" />
      <Skeleton className="mt-8 h-10 w-72 max-w-full" />
      <Skeleton className="mt-3 h-4 w-full max-w-xl" />
      <div className="mt-8"><DashboardWorkspaceSkeleton /></div>
    </DashboardLoadingFrame>
  );
}
