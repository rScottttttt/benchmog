import { Suspense } from 'react'
import type { Metadata, Viewport } from 'next'
import { Inter, Space_Grotesk } from 'next/font/google'
import './globals.css'
import { BottomNav } from '@/components/BottomNav'
import { AuthProvider } from '@/components/AuthProvider'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'swap',
  weight: ['500', '600', '700'],
})

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://benchmog.vercel.app'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'BenchMog — every bench in the UK',
    template: '%s · BenchMog',
  },
  description:
    'Map every bench in the UK, rate the views, post double-sided bench photos, and build a streak to unlock secret benches on hilltops and clifftops.',
  applicationName: 'BenchMog',
  keywords: [
    'benches', 'UK', 'map', 'walking', 'hiking', 'viewpoints',
    'OpenStreetMap', 'bench streak', 'secret benches',
  ],
  openGraph: {
    title: 'BenchMog — every bench in the UK',
    description:
      'Find benches, rate the view, post double-sided photos, build a streak and unlock secret benches with the best views in Britain.',
    url: siteUrl,
    siteName: 'BenchMog',
    locale: 'en_GB',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BenchMog — every bench in the UK',
    description: 'Build a bench streak. Unlock the secret ones.',
  },
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'BenchMog',
    statusBarStyle: 'black-translucent',
  },
}

export const viewport: Viewport = {
  themeColor: '#080a08',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GB" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="min-h-dvh bg-ink-950 text-chalk antialiased">
        <AuthProvider>
          <div className="pb-20">{children}</div>
          {/* Reads the current path, so it streams in after the static shell. */}
          <Suspense fallback={null}>
            <BottomNav />
          </Suspense>
        </AuthProvider>
      </body>
    </html>
  )
}
