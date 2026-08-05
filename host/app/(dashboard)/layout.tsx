import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/shell/dashboard-shell";
import { PublicCatalogShell } from "@/components/dashboard/shell/public-catalog-shell";
import { getOptionalDashboardUser } from "@/lib/dashboard/client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await getOptionalDashboardUser();
  return user ? <DashboardShell user={user}>{children}</DashboardShell> : <PublicCatalogShell>{children}</PublicCatalogShell>;
}
