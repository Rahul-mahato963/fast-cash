import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    background_color: '#ded5be',
    categories: ['finance', 'business', 'productivity'],
    description: 'Fast Cash loan portal for applications, identity verification, and repayments.',
    display: 'standalone',
    icons: [
      {
        purpose: 'any',
        sizes: '192x192',
        src: '/icons/icon-192.png',
        type: 'image/png',
      },
      {
        purpose: 'any',
        sizes: '512x512',
        src: '/icons/icon-512.png',
        type: 'image/png',
      },
      {
        purpose: 'maskable',
        sizes: '512x512',
        src: '/icons/maskable-icon-512.png',
        type: 'image/png',
      },
    ],
    id: '/',
    name: 'Fast Cash',
    orientation: 'portrait-primary',
    scope: '/',
    short_name: 'Fast Cash',
    start_url: '/',
    theme_color: '#145c54',
  }
}
