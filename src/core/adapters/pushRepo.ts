import { supabase } from './supabase'
import { currentSubscription, pushSupported } from './push'
import type { NotificationSettings } from '@/domain/notifications/settingsSchema'

export interface Device {
  id: string
  label: string
  endpoint: string
  last_seen: string
  expired_at: string | null
}
const client = () => {
  if (!supabase) throw new Error('Accounts are not configured.')
  return supabase
}
const fail = (e: { message: string } | null) => {
  if (e) throw new Error(e.message)
}

export async function listDevices(): Promise<Device[]> {
  const { data, error } = await client()
    .from('push_subscriptions')
    .select('id,label,endpoint,last_seen,expired_at')
    .order('created_at', { ascending: false })
  fail(error)
  return (data ?? []) as Device[]
}
export async function upsertDevice(sub: PushSubscriptionJSON, label: string): Promise<void> {
  if (!sub.endpoint || !sub.keys?.p256dh || !sub.keys.auth) throw new Error('The browser returned an incomplete subscription.')
  const { error } = await client().from('push_subscriptions').upsert(
    {
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth_secret: sub.keys.auth,
      label,
      last_seen: new Date().toISOString(),
      expired_at: null,
      failures: 0,
    },
    { onConflict: 'endpoint' },
  )
  fail(error)
}
export async function removeDevice(id: string): Promise<void> {
  fail((await client().from('push_subscriptions').delete().eq('id', id)).error)
}

/** The scheduler needs the user's time zone and reminder settings; both live here, never in the client-only settings table. */
export async function upsertPrefs(settings: NotificationSettings): Promise<void> {
  if (!supabase) return
  fail(
    (
      await supabase
        .from('notification_prefs')
        .upsert(
          { tz: Intl.DateTimeFormat().resolvedOptions().timeZone, settings, updated_at: new Date().toISOString() },
          { onConflict: 'user_id' },
        )
    ).error,
  )
}

/** On sign-out: unsubscribe this browser and delete its server row so the next account on this device gets nothing from this one. */
export async function detachThisDevice(): Promise<void> {
  if (!supabase || !pushSupported()) return
  try {
    const sub = await currentSubscription()
    if (!sub) return
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
    await sub.unsubscribe()
  } catch {
    /* best effort */
  }
}
