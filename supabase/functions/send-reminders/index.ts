// Runs every minute (see the cron snippet in migration 0007). Uses the SAME reminder rules as the app.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'
import { dueReminders } from '../../../src/domain/notifications/reminders.ts'
import { notificationSettingsSchema } from '../../../src/domain/notifications/settingsSchema.ts'
import { localDateTime } from '../../../src/shared/lib/tz.ts'

const env = (k: string) => Deno.env.get(k) ?? ''
const MAX_ATTEMPTS = 3

Deno.serve(async (req) => {
  if (!env('CRON_SECRET') || req.headers.get('x-cron-secret') !== env('CRON_SECRET')) return new Response('forbidden', { status: 403 })
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
  webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'))

  const { data: subs } = await db
    .from('push_subscriptions')
    .select('id,user_id,endpoint,p256dh,auth_secret,failures')
    .is('expired_at', null)
  const byUser = new Map<string, NonNullable<typeof subs>>()
  for (const s of subs ?? []) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s])
  let sent = 0

  for (const [uid, devices] of byUser) {
    const { data: prefs } = await db.from('notification_prefs').select('tz,settings').eq('user_id', uid).maybeSingle()
    const settings = notificationSettingsSchema.safeParse(prefs?.settings ?? {})
    if (!settings.success) continue
    let when: { today: string; nowHM: string }
    try {
      when = localDateTime(new Date(), prefs?.tz ?? 'UTC')
    } catch {
      when = localDateTime(new Date(), 'UTC')
    }

    const { data: recs } = await db
      .from('records')
      .select('entity,data')
      .eq('user_id', uid)
      .is('deleted_at', null)
      .in('entity', ['tasks', 'habits', 'checkins'])
    const of = (e: string) => (recs ?? []).filter((r) => r.entity === e).map((r) => r.data)
    const { data: log } = await db.from('push_deliveries').select('key,status,attempts').eq('user_id', uid).eq('day', when.today)
    const finished = new Set(
      (log ?? []).filter((r) => r.status === 'sent' || r.status === 'failed' || r.attempts >= MAX_ATTEMPTS).map((r) => r.key),
    )

    for (const d of dueReminders({
      ...when,
      settings: settings.data,
      tasks: of('tasks'),
      habits: of('habits'),
      checkins: of('checkins'),
      existingKeys: finished,
    })) {
      const prior = (log ?? []).find((r) => r.key === d.key)
      const attempts = (prior?.attempts ?? 0) + 1
      // Claim the delivery first. The (user, key) primary key makes this safe if two runs overlap.
      const claim = prior
        ? await db
            .from('push_deliveries')
            .update({ attempts, status: 'pending', updated_at: new Date().toISOString() })
            .eq('user_id', uid)
            .eq('key', d.key)
            .eq('status', 'retry')
            .select('key')
        : await db.from('push_deliveries').insert({ user_id: uid, key: d.key, day: when.today, attempts, status: 'pending' }).select('key')
      if (claim.error || !claim.data?.length) continue

      let ok = 0,
        transient = 0,
        lastError = ''
      for (const s of devices) {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_secret } },
            JSON.stringify({ title: d.title, body: d.body, tag: d.key, url: `/#${d.targetKey}` }),
            { TTL: 3600 },
          )
          ok++
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode
          lastError = String((e as Error).message).slice(0, 200)
          if (code === 404 || code === 410)
            await db.from('push_subscriptions').update({ expired_at: new Date().toISOString() }).eq('id', s.id)
          else {
            transient++
            await db
              .from('push_subscriptions')
              .update({ failures: s.failures + 1 })
              .eq('id', s.id)
          }
        }
      }
      const status = ok > 0 ? 'sent' : transient > 0 && attempts < MAX_ATTEMPTS ? 'retry' : 'failed'
      await db
        .from('push_deliveries')
        .update({ status, error: lastError || null, updated_at: new Date().toISOString() })
        .eq('user_id', uid)
        .eq('key', d.key)
      if (ok > 0) sent++
    }
  }
  return Response.json({ sent })
})
