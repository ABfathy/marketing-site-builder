'use client'

import { useEffect } from 'react'
import type { RouteErrorProps } from '@/lib/errors/types'

export function RouteError({
  children,
  error,
  reset,
  unstable_retry,
}: RouteErrorProps & { children: (retry: () => void) => React.ReactNode }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return children(unstable_retry ?? reset)
}
