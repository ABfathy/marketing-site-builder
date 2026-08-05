'use client'

import { RouteError } from '@/components/errors/route-error'
import type { RouteErrorProps } from '@/lib/errors/types'
import { DashboardErrorState } from '@/components/dashboard/shell/dashboard-state'

export default function DashboardRouteError(props: RouteErrorProps) {
  return (
    <RouteError {...props}>
      {(retry) => <DashboardErrorState reset={retry} standalone />}
    </RouteError>
  )
}
