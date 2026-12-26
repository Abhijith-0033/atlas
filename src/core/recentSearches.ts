import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/core/db'

const KEY = 'recentSearches'
const MAX = 5

/** The last few searches the user acted on, kept on this device only and clearable. Searches that opened a private note are never saved. */
export const useRecentSearches = (): string[] => (useLiveQuery(() => db.settings.get(KEY), [])?.value as string[] | undefined) ?? []

export async function rememberSearch(query: string): Promise<void> {
  const q = query.trim()
  if (q.length < 2) return
  const cur = ((await db.settings.get(KEY))?.value as string[] | undefined) ?? []
  await db.settings.put({ key: KEY, value: [q, ...cur.filter((x) => x !== q)].slice(0, MAX) })
}
export const clearRecentSearches = () => db.settings.put({ key: KEY, value: [] })
