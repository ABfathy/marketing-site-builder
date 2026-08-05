'use client'

import { useEffect } from 'react'
import { DashboardErrorState } from '@/components/dashboard/shell/dashboard-state'

export default function DashboardRouteError({
  error,
  reset,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  reset: () => void
  unstable_retry?: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return <DashboardErrorState reset={unstable_retry ?? reset} standalone />
}
