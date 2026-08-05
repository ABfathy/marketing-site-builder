import { PublicLandingPage } from "@/components/landing/public-landing-page";
import { getOptionalDashboardUser } from "@/lib/dashboard/client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getOptionalDashboardUser("/");
  return <PublicLandingPage user={user} />;
}
