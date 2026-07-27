import { redirect } from "next/navigation";

export default async function OrganizationPage({ params }: { params: Promise<{ organizationSlug: string }> }) {
  const { organizationSlug } = await params;
  redirect(`/organizations/${organizationSlug}/sites`);
}
