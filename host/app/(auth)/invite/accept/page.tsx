import { InviteAcceptForm } from "@/components/auth/invite-accept-form";
import type { InviteSearchParams } from "@/lib/auth/types";

export default async function InviteAcceptPage({
  searchParams,
}: {
  searchParams: Promise<InviteSearchParams>;
}) {
  const params = await searchParams;
  return <InviteAcceptForm token={params.token ?? ""} />;
}
