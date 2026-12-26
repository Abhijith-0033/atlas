import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/core/db'
import { supabase } from '@/core/adapters/supabase'
import { appSettingsSchema, parseSettings, type AppSettings } from './schema'

const KEY = 'app'
interface Stored {
  updatedAt: number
  data: unknown
}
const readStored = async () => (await db.settings.get(KEY))?.value as Stored | undefined

export const readAppSettings = async () => parseSettings((await readStored())?.data)

export async function saveAppSettings(next: AppSettings): Promise<void> {
  await db.settings.put({ key: KEY, value: { updatedAt: Date.now(), data: appSettingsSchema.parse(next) } satisfies Stored })
  void syncSettings().catch(() => {}) // best effort; the regular sync loop retries
}

export function useAppSettings(): [AppSettings, (next: AppSettings) => Promise<void>] {
  const stored = useLiveQuery(() => db.settings.get(KEY), [])
  return [parseSettings((stored?.value as Stored | undefined)?.data), saveAppSettings]
}

/** Whole-document last-write-wins by timestamp. Settings are small and rarely edited on two devices at once. */
export const decideSync = (local?: number, remote?: number): 'pull' | 'push' | 'none' =>
  remote === undefined
    ? local === undefined
      ? 'none'
      : 'push'
    : local === undefined || remote > local
      ? 'pull'
      : local > remote
        ? 'push'
        : 'none'

export async function syncSettings(): Promise<void> {
  if (!supabase) return
  const local = await readStored()
  const { data: remote, error } = await supabase.from('user_settings').select('data,updated_at').maybeSingle()
  if (error) throw new Error(error.message)
  const action = decideSync(local?.updatedAt, remote ? Number(remote.updated_at) : undefined)
  if (action === 'pull' && remote)
    await db.settings.put({ key: KEY, value: { updatedAt: Number(remote.updated_at), data: parseSettings(remote.data) } satisfies Stored })
  if (action === 'push' && local) {
    const { error: e } = await supabase
      .from('user_settings')
      .upsert({ data: local.data, updated_at: local.updatedAt }, { onConflict: 'user_id' })
    if (e) throw new Error(e.message)
  }
}
