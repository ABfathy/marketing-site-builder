import { headers } from 'next/headers'
import { SiteNotFoundState } from '@/components/site/site-not-found-state'
import { isSafeSiteHomePath, SITE_HOME_HEADER } from '@/lib/tenant/routing'

export default async function SitesNotFound() {
  const homePath = (await headers()).get(SITE_HOME_HEADER)
  return (
    <SiteNotFoundState
      homeHref={homePath && isSafeSiteHomePath(homePath) ? homePath : '/'}
    />
  )
}
