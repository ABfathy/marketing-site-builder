import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { CmsUnavailableState } from "@/components/dashboard/dashboard-state";
import { PublicCatalogShell } from "@/components/dashboard/public-catalog-shell";
import { getOptionalDashboardUser } from "@/lib/dashboard/client";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  let user;
  try {
    user = await getOptionalDashboardUser();
  } catch (error) {
    console.error("[dashboard] CMS is unavailable while resolving the session.", error);
    return <CmsUnavailableState standalone />;
  }
  return user ? <DashboardShell user={user}>{children}</DashboardShell> : <PublicCatalogShell>{children}</PublicCatalogShell>;
}
