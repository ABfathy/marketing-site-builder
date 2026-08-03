'use client'

import { useEffect } from 'react'
import { CmsUnavailableState } from '@/components/dashboard/dashboard-state'

export default function SiteError({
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

  return <CmsUnavailableState reset={unstable_retry ?? reset} standalone />
}
