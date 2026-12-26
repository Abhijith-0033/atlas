import { countPendingMedia } from '@/core/attachments'
import { db } from '@/core/db'
import { detachThisDevice } from '@/core/adapters/pushRepo'
import { useConfirm } from '@/shared/ui/ConfirmDialog'
import { useAuth } from './AuthProvider'

/** The one sign-out path: warns about unsynced changes, detaches push, then clears this device so the next account starts clean. */
export function useSignOut() {
  const auth = useAuth()
  const confirm = useConfirm()
  return async (scope: 'local' | 'global' = 'local'): Promise<boolean> => {
    const pending = (await db.outbox.count()) + (await countPendingMedia())
    if (pending > 0 && !(await confirm({ intent: 'signOut', entity: 'changes', count: pending }))) return false
    await detachThisDevice()
    await auth.signOut(scope)
    await Promise.all(db.tables.map((t) => t.clear()))
    return true
  }
}
