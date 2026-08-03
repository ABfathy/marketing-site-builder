import type { Metadata } from 'next'
import { headers } from 'next/headers'
import {
  DM_Mono,
  DM_Sans,
  Inter,
  Manrope,
  Outfit,
  Playfair_Display,
  Syne,
} from 'next/font/google'
import {
  DEFAULT_LOCALE,
  SITE_LOCALE_HEADER,
  isSiteLocale,
} from '@/lib/site/locale'
import './globals.css'
import { TooltipProvider } from '@/components/ui/tooltip'

const playfair = Playfair_Display({
  variable: '--font-playfair',
  subsets: ['latin'],
  display: 'swap',
})

const dmSans = DM_Sans({
  variable: '--font-dm-sans',
  subsets: ['latin'],
  display: 'swap',
})

const outfit = Outfit({
  variable: '--font-outfit',
  subsets: ['latin'],
  display: 'swap',
})

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  display: 'swap',
})

const syne = Syne({
  variable: '--font-syne',
  subsets: ['latin'],
  display: 'swap',
})

const manrope = Manrope({
  variable: '--font-manrope',
  subsets: ['latin'],
  display: 'swap',
})

const dmMono = DM_Mono({
  variable: '--font-dm-mono',
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Marketing Site Builder',
  description: 'A workspace for managing Strapi-backed marketing sites.',
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const requestHeaders = await headers()
  const requestedLocale = requestHeaders.get(SITE_LOCALE_HEADER)
  const locale = isSiteLocale(requestedLocale)
    ? requestedLocale
    : DEFAULT_LOCALE

  return (
    <html
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      lang={locale}
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      className={`${playfair.variable} ${dmSans.variable} ${outfit.variable} ${inter.variable} ${syne.variable} ${manrope.variable} ${dmMono.variable}`}
    >
      <body>
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  )
}
