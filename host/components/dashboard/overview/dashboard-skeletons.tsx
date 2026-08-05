import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export function DashboardLoadingFrame({ label, children }: { label: string; children: ReactNode }) {
  return <div aria-busy="true" aria-label={label} role="status" className="flex flex-1 flex-col py-10 text-[var(--dashboard-fg)] antialiased sm:py-14">{children}</div>;
}

export function DashboardWorkspaceSkeleton({ count = 3 }: { count?: number }) {
  return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: count }, (_, index) => <div key={index} className="rounded-[24px] border border-[var(--dashboard-border)] bg-[var(--dashboard-surface)] p-6"><Skeleton className="size-12 rounded-2xl" /><Skeleton className="mt-8 h-5 w-2/3" /><Skeleton className="mt-3 h-4 w-full" /><Skeleton className="mt-2 h-4 w-4/5" /><Skeleton className="mt-8 h-px w-full" /></div>)}</div>;
}
