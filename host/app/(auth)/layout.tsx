import type { ReactNode } from 'react'
import {
  dashboardFontClassName,
  dashboardFontVariables,
} from '@/app/fonts/dashboard'

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${dashboardFontVariables} ${dashboardFontClassName} min-h-[100dvh]`}
    >
      {children}
    </div>
  )
}
