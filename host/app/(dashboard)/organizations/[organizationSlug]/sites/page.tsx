import { notFound } from "next/navigation";
import { OrganizationSitesView } from "@/components/dashboard/organizations/organization-sites-view";
import { getDashboardMembers, getDashboardOrganization } from "@/lib/dashboard/client";
import { MembersPanel } from "@/components/dashboard/organizations/members-panel";
import type { DashboardOrganizationParams } from "@/lib/dashboard/types";

export default async function OrganizationSitesPage({ params }: { params: Promise<DashboardOrganizationParams> }) {
  const { organizationSlug } = await params;
  const data = await getDashboardOrganization(organizationSlug);
  if (!data) notFound();
  const canManage = data.organization.role === "owner" || data.organization.role === "admin";
  const members = canManage ? await getDashboardMembers(organizationSlug) : [];

  return <><OrganizationSitesView data={data} />{canManage ? <div className="mx-auto w-full max-w-[1440px] px-5 pb-10 sm:px-8 lg:px-12"><MembersPanel organizationSlug={organizationSlug} members={members} role={data.organization.role} /></div> : null}</>;
}
