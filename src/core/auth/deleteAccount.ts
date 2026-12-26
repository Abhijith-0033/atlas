import { db } from '@/core/db'
import { supabase } from '@/core/adapters/supabase'
import { detachThisDevice } from '@/core/adapters/pushRepo'

/** Asks the server to delete the account and all its data, then clears this device. Returns an error message, or null on success. */
export async function deleteAccount(password: string): Promise<string | null> {
  if (!supabase) return 'Accounts are not set up, so there is nothing to delete on a server.'
  const { error } = await supabase.functions.invoke('delete-account', { body: { password } })
  if (error) {
    try {
      const body = await (error as { context?: Response }).context?.json()
      if (body?.error) return String(body.error)
    } catch {
      /* fall through */
    }
    return 'The account could not be deleted. Check your connection and try again.'
  }
  await detachThisDevice() // best effort: the server rows are already gone
  await supabase.auth.signOut({ scope: 'local' })
  await Promise.all(db.tables.map((t) => t.clear()))
  return null
}
