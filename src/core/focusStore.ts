import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/core/db'
import { IDLE, type TimerState } from '@/domain/focus/timer'

const KEY = 'focusTimer'

/** The running timer survives reloads, phone sleep and app restarts. It is per device and is not synced. */
export function usePersistedTimer(): [TimerState, (next: TimerState) => Promise<void>, boolean] {
  const stored = useLiveQuery(() => db.settings.get(KEY), [])
  const state = (stored?.value as TimerState | undefined) ?? IDLE
  return [
    state,
    async (next) => {
      await db.settings.put({ key: KEY, value: next })
    },
    stored !== undefined || false,
  ]
}
