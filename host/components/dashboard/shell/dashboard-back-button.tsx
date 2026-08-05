"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { dashboardParentHref } from "@/lib/dashboard/routing";

export function DashboardBackButton({ className }: { className?: string }) {
  const pathname = usePathname();
  const href = dashboardParentHref(pathname || "/");
  if (!href) return null;

  return (
    <Link
      href={href}
      aria-label="Back to previous dashboard level"
      className={cn("inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--dashboard-border-strong)] bg-[var(--dashboard-surface)] pl-3.5 pr-4 text-xs font-bold text-[var(--dashboard-muted-strong)] shadow-[var(--dashboard-shadow)] transition-[background-color,border-color,color,transform] duration-200 hover:border-[var(--dashboard-accent)] hover:bg-[var(--dashboard-surface-hover)] hover:text-[var(--dashboard-fg)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dashboard-ring)]", className)}
    >
      <ArrowLeft size={15} aria-hidden="true" />
      Back
    </Link>
  );
}
