import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrganizationSitesView } from "@/components/dashboard/organizations/organization-sites-view";
import { getDashboardMembers, getDashboardOrganization } from "@/lib/dashboard/client";
import { WorkspaceAccessDialog } from "@/components/dashboard/organizations/workspace-access-dialog";
import type { DashboardOrganizationParams } from "@/lib/dashboard/types";
import type { DashboardRole } from "@/lib/dashboard/types";
import { Skeleton } from "@/components/ui/skeleton";

async function WorkspaceAccessAction({ organizationSlug, role }: { organizationSlug: string; role: DashboardRole }) {
  const members = await getDashboardMembers(organizationSlug);
  return <WorkspaceAccessDialog organizationSlug={organizationSlug} members={members} role={role} />;
}

export default async function OrganizationSitesPage({ params }: { params: Promise<DashboardOrganizationParams> }) {
  const { organizationSlug } = await params;
  const data = await getDashboardOrganization(organizationSlug);
  if (!data) notFound();
  const canManage = data.organization.role === "owner" || data.organization.role === "admin";

  const accessAction = canManage
    ? <Suspense fallback={<Skeleton className="h-11 w-40 rounded-xl" role="status" aria-label="Loading access manager" />}><WorkspaceAccessAction organizationSlug={organizationSlug} role={data.organization.role} /></Suspense>
    : null;

  return <OrganizationSitesView data={data} action={accessAction} />;
}
