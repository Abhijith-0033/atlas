import { useCallback, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/core/db'
import { syncSettings } from '@/core/settings/store'
import { countPendingMedia } from '@/core/attachments'
import { syncAttachments } from './mediaSync'
import { pullChanges, pushOutbox } from './syncEngine'

export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error'

export function useSync(enabled: boolean) {
  const [status, setStatus] = useState<SyncStatus>('idle')
  const pending = useLiveQuery(async () => (await db.outbox.count()) + (enabled ? await countPendingMedia() : 0), [enabled]) ?? 0
  const conflicts = useLiveQuery(() => db.outbox.filter((o) => !!o.conflict).count(), []) ?? 0
  const running = useRef(false)
  const run = useCallback(async () => {
    if (!enabled || running.current) return
    if (!navigator.onLine) {
      setStatus('offline')
      return
    }
    running.current = true
    setStatus('syncing')
    try {
      const r = await pushOutbox()
      if (r.error) throw new Error(r.error)
      await pullChanges()
      await syncSettings()
      await syncAttachments()
      setStatus('idle')
    } catch {
      setStatus('error')
    } finally {
      running.current = false
    }
  }, [enabled])
  useEffect(() => {
    void run()
    const timer = setInterval(() => void run(), 30_000)
    const goOffline = () => setStatus('offline')
    const goOnline = () => void run()
    addEventListener('online', goOnline)
    addEventListener('offline', goOffline)
    return () => {
      clearInterval(timer)
      removeEventListener('online', goOnline)
      removeEventListener('offline', goOffline)
    }
  }, [run])
  useEffect(() => {
    if (pending > 0) void run()
  }, [pending, run])
  return { status, pending, conflicts, run }
}
