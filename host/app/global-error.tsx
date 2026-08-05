'use client'

import { useEffect } from 'react'
import { GlobalErrorState } from '@/components/errors/global-error-state'
import type { RouteErrorProps } from '@/lib/errors/types'

export default function GlobalError({
  error,
  reset,
  unstable_retry,
}: RouteErrorProps) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return <GlobalErrorState onRetry={unstable_retry ?? reset} />
}
