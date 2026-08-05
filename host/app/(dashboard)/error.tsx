'use client'

import { useEffect } from 'react'
import { DashboardErrorState } from '@/components/dashboard/shell/dashboard-state'
import type { RouteErrorProps } from '@/lib/errors/types'

export default function DashboardRouteError({
  error,
  reset,
  unstable_retry,
}: RouteErrorProps) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return <DashboardErrorState reset={unstable_retry ?? reset} standalone />
}
