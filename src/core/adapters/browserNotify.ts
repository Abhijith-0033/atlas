export type Permission = NotificationPermission | 'unsupported'
export const permissionState = (): Permission => ('Notification' in window ? Notification.permission : 'unsupported')
export const requestPermission = async (): Promise<Permission> =>
  'Notification' in window ? Notification.requestPermission() : 'unsupported'

/** Local notification through the service worker (needed on Android Chrome). Works while the app is open or recently active; not server push. */
export async function notify(title: string, body: string, tag: string): Promise<void> {
  if (permissionState() !== 'granted') return
  const reg = await navigator.serviceWorker?.getRegistration()
  if (reg) await reg.showNotification(title, { body, tag, icon: '/icon.svg' })
  else new Notification(title, { body, tag })
}
