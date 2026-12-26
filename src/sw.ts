import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

interface PushEvt {
  data: { json(): unknown } | null
  waitUntil(p: Promise<unknown>): void
}
interface ClickEvt {
  notification: { close(): void; data?: { url?: string } }
  waitUntil(p: Promise<unknown>): void
}
interface WindowClient {
  url: string
  focus(): Promise<unknown>
  navigate(url: string): Promise<unknown>
}
interface Scope {
  __WB_MANIFEST: { url: string; revision: string | null }[]
  registration: { showNotification(title: string, options: object): Promise<void> }
  clients: { claim(): Promise<void>; matchAll(o: object): Promise<WindowClient[]>; openWindow(url: string): Promise<unknown> }
  skipWaiting(): void
  addEventListener(type: 'activate', l: (e: { waitUntil(p: Promise<unknown>): void }) => void): void
  addEventListener(type: 'push', l: (e: PushEvt) => void): void
  addEventListener(type: 'notificationclick', l: (e: ClickEvt) => void): void
}
const sw = self as unknown as Scope

precacheAndRoute((self as unknown as Pick<Scope, '__WB_MANIFEST'>).__WB_MANIFEST) // must read literally as self.__WB_MANIFEST once compiled
cleanupOutdatedCaches()
sw.skipWaiting()
sw.addEventListener('activate', (e) => e.waitUntil(sw.clients.claim())) // a new version controls open tabs immediately

// Any page navigation, online or offline, is answered by the cached app shell, so deep links and reloads never show a browser error page.
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')))

/** Payload is JSON from the scheduler: { title, body, tag, url }. The tag equals the in-app reminder key, so a device never shows the same reminder twice. */
sw.addEventListener('push', (e) => {
  const p = (e.data?.json() ?? {}) as { title?: string; body?: string; tag?: string; url?: string }
  e.waitUntil(
    sw.registration.showNotification(p.title ?? 'Atlas', {
      body: p.body ?? '',
      tag: p.tag,
      icon: '/icon.svg',
      data: { url: p.url ?? '/' },
    }),
  )
})

sw.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = e.notification.data?.url ?? '/'
  e.waitUntil(
    (async () => {
      const open = (await sw.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0]
      if (open) {
        await open.focus()
        await open.navigate(url)
      } else await sw.clients.openWindow(url)
    })(),
  )
})
