import { useEffect, useRef } from 'react'
import { readRecords } from '@/core/queries'
import { notify } from '@/core/adapters/browserNotify'
import { useEntityMutations } from '@/core/createEntityModule'
import { timeKey, toDateKey } from '@/shared/lib/date'
import { notificationEntity } from '@/domain/entities'
import { dueReminders } from '@/domain/notifications/reminders'
import { readSettings } from '@/core/settings/notifications'

let busy = false // one scheduler pass at a time, even under StrictMode

/** Client-side scheduler: checks every minute and when the app returns to the foreground. Server push comes with the push phase. */
export function useReminderEngine() {
  const m = useEntityMutations(notificationEntity)
  const ref = useRef(m)
  ref.current = m
  useEffect(() => {
    const tick = async () => {
      if (busy) return
      busy = true
      try {
        const settings = await readSettings()
        const drafts = dueReminders({
          today: toDateKey(),
          nowHM: timeKey(),
          settings,
          tasks: await readRecords('tasks'),
          habits: await readRecords('habits'),
          checkins: await readRecords('checkins'),
          existingKeys: new Set((await readRecords('notifications', { includeDeleted: true })).map((n) => String(n.key))), // deleted ones count, so clearing never brings them back today
        })
        for (const d of drafts) {
          await ref.current.createRecord({
            category: d.category,
            kind: d.kind,
            title: d.title,
            body: d.body,
            key: d.key,
            read: false,
            targetKey: d.targetKey,
            targetId: d.targetId,
          })
          if (settings.browser) await notify(d.title, d.body, d.key)
        }
      } finally {
        busy = false
      }
    }
    void tick()
    const id = setInterval(() => void tick(), 60_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
}
