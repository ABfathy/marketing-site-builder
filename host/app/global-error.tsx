'use client'

import { RouteError } from '@/components/errors/route-error'
import type { RouteErrorProps } from '@/lib/errors/types'
import { GlobalErrorState } from '@/components/errors/global-error-state'

export default function GlobalError(props: RouteErrorProps) {
  return (
    <RouteError {...props}>
      {(retry) => <GlobalErrorState onRetry={retry} />}
    </RouteError>
  )
}
