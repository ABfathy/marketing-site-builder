import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { DashboardNotFoundState } from '@/components/dashboard/shell/dashboard-state'
import { isSafeSiteHomePath, SITE_HOME_HEADER } from '@/lib/tenant/routing'

export default async function GlobalNotFound() {
  const siteHomePath = (await headers()).get(SITE_HOME_HEADER)
  if (siteHomePath && isSafeSiteHomePath(siteHomePath)) redirect(siteHomePath)

  return <DashboardNotFoundState standalone />
}
