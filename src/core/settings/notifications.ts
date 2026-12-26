import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/core/db'
import { upsertPrefs } from '@/core/adapters/pushRepo'
import { notificationSettingsSchema, type NotificationSettings } from '@/domain/notifications/settingsSchema'

export { notificationSettingsSchema, type NotificationSettings }

export const readSettings = async () => notificationSettingsSchema.parse((await db.settings.get('notifications'))?.value ?? {})

export function useNotificationSettings(): [NotificationSettings, (next: NotificationSettings) => Promise<void>] {
  const stored = useLiveQuery(() => db.settings.get('notifications'), [])
  const parsed = notificationSettingsSchema.safeParse(stored?.value ?? {})
  const value = parsed.success ? parsed.data : notificationSettingsSchema.parse({})
  return [
    value,
    async (next) => {
      const clean = notificationSettingsSchema.parse(next)
      await db.settings.put({ key: 'notifications', value: clean })
      void upsertPrefs(clean).catch(() => {}) // best effort: the server scheduler reads these preferences
    },
  ]
}
