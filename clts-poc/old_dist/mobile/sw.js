// CLTS Field service worker. Scope is the folder this file lives in (/mobile/ or /clts/mobile/).
// 1. Shows system notifications for the app (Android requires a service worker for this).
// 2. Keeps the app shell available offline: network first, cached copy when there is no signal.

const CACHE = 'clts-field-v3'
const APP = new URL('./', self.location).pathname
const SITE = new URL('../', self.location).pathname

function cacheable(pathname) {
  return (
    pathname.startsWith(APP) ||
    pathname.startsWith(`${SITE}assets/`) ||
    pathname.startsWith(`${SITE}child/`) ||
    pathname.startsWith(`${SITE}home/`) ||
    pathname.startsWith(`${SITE}vector/`) ||
    pathname.startsWith(`${SITE}brand/`) ||
    pathname === `${SITE}child-placeholder.svg` ||
    pathname === `${SITE}login-bg.svg`
  )
}

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || !cacheable(url.pathname)) return
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put(request, copy))
        }
        return response
      })
      .catch(() =>
        caches.match(request).then((hit) => hit || (request.mode === 'navigate' ? caches.match(APP) : Response.error())),
      ),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = (event.notification.data && event.notification.data.url) || APP
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (client.url.includes(APP) && 'focus' in client) return client.focus()
      }
      return self.clients.openWindow(target)
    }),
  )
})
