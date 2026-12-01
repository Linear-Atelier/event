import React, { Suspense } from 'react'
import type { Metadata, Viewport } from 'next'
import { Nunito_Sans } from 'next/font/google'
import { getServerUser } from '@/lib/auth'
import { AppNavbar } from '@/components/AppNavbar'
import { PageNavigationLoader } from '@/components/PageNavigationLoader'
import { PwaInstallPrompt } from '@/components/PwaInstallPrompt'
import { SessionExpiryGuard } from '@/components/SessionExpiryGuard'
import './styles.css'

const nunitoSans = Nunito_Sans({
  subsets: ['latin'],
  variable: '--font-nunito-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'AIAIA Cochin - Manager by Linear Atelier',
  description: 'Manager for AIAIA Cochin Branch · Linear Atelier',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    title: 'AIAIA Cochin',
    statusBarStyle: 'default',
  },
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
      'max-video-preview': -1,
      'max-image-preview': 'none',
      'max-snippet': -1,
    },
  },
}

export const viewport: Viewport = {
  themeColor: '#0a0a0a',
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props
  const user = await getServerUser()

  return (
    <html lang="en" className={nunitoSans.variable}>
      <head>
        <link href="/favicon.ico" rel="icon" sizes="32x32" />
        <link href="/AIAIA Logo.png" rel="apple-touch-icon" />
      </head>
      <body className="min-h-screen bg-neutral-50 font-sans text-neutral-900 antialiased">
        <Suspense fallback={null}>
          <PageNavigationLoader />
        </Suspense>
        {user ? (
          <div className="flex min-h-screen flex-col">
            <AppNavbar user={user} />
            <div className="">{children}</div>
            <PwaInstallPrompt />
            <SessionExpiryGuard />
          </div>
        ) : (
          children
        )}
      </body>
    </html>
  )
}
