import type { Metadata, Viewport } from 'next'
import React from 'react'
import './styles.css'

export const metadata: Metadata = {
  applicationName: 'Fast Cash',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Fast Cash',
  },
  description: 'Fast Cash loan application portal.',
  formatDetection: {
    telephone: false,
  },
  icons: {
    apple: [{ sizes: '180x180', url: '/icons/apple-touch-icon.png' }],
    icon: [
      { sizes: '192x192', type: 'image/png', url: '/icons/icon-192.png' },
      { sizes: '512x512', type: 'image/png', url: '/icons/icon-512.png' },
    ],
  },
  manifest: '/manifest.webmanifest',
  title: {
    default: 'Fast Cash - Digital Loan Portal',
    template: '%s | Fast Cash',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  initialScale: 1,
  themeColor: '#145c54',
  width: 'device-width',
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props

  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
