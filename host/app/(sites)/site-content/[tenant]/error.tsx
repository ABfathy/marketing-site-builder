'use client'

import { RouteError } from '@/components/errors/route-error'
import type { RouteErrorProps } from '@/lib/errors/types'
import { SiteErrorState } from '@/components/site/site-error-state'

export default function TenantError(props: RouteErrorProps) {
  return (
    <RouteError {...props}>
      {(retry) => <SiteErrorState reset={retry} />}
    </RouteError>
  )
}
