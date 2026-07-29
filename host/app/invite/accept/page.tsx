import { InviteAcceptForm } from "@/components/auth/invite-accept-form";

export default async function InviteAcceptPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const params = await searchParams;
  return <InviteAcceptForm token={params.token ?? ""} />;
}
