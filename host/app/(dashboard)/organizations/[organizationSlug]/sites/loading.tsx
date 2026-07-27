import { Breadcrumb } from "@/components/ui/breadcrumb";
import { SiteGridSkeleton } from "@/components/dashboard/dashboard-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function SitesLoading() {
  return <div className="flex-1 py-10 sm:py-14"><Breadcrumb items={[{ label: "Overview", href: "/" }, { label: "Organizations", href: "/organizations" }, { label: "Sites" }]} /><div className="mt-8"><Skeleton className="h-10 w-72" /><Skeleton className="mt-3 h-4 w-full max-w-xl" /></div><div className="mt-8"><SiteGridSkeleton /></div></div>;
}
