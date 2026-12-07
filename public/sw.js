const STATIC_CACHE = 'secure-loan-static-v1'
const STATIC_ASSETS = [
  '/offline.html',
  '/icons/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-icon-512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => cache.addAll(STATIC_ASSETS)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(cacheNames.filter((cacheName) => cacheName !== STATIC_CACHE).map((cacheName) => caches.delete(cacheName))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event

  if (request.method !== 'GET') {
    return
  }

  const url = new URL(request.url)

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/offline.html')))
    return
  }

  const shouldCacheStaticAsset =
    url.origin === self.location.origin &&
    (url.pathname === '/offline.html' ||
      url.pathname === '/manifest.webmanifest' ||
      url.pathname.startsWith('/icons/'))

  if (!shouldCacheStaticAsset) {
    return
  }

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse
      }

      return fetch(request).then((response) => {
        const responseToCache = response.clone()
        caches.open(STATIC_CACHE).then((cache) => cache.put(request, responseToCache))
        return response
      })
    }),
  )
})
