import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DashboardNotFoundState } from "@/components/dashboard/dashboard-state";
import { SITE_HOME_HEADER } from "@/lib/tenant/routing";

function isSafeSiteHomePath(value: string): boolean {
  return /^\/(?:[A-Za-z0-9._~-]+)?(?:\/ar)?$/.test(value);
}

export default async function GlobalNotFound() {
  const siteHomePath = (await headers()).get(SITE_HOME_HEADER);
  if (siteHomePath && isSafeSiteHomePath(siteHomePath)) redirect(siteHomePath);

  return <DashboardNotFoundState standalone />;
}
