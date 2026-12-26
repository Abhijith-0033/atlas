import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { markRecovery } from './authEvents'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** Null when env vars are missing: the app then runs in local-only mode. Only the anon key ever ships to the client. PKCE keeps tokens out of the address bar. */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } })
    : null

supabase?.auth.onAuthStateChange((event) => {
  if (event === 'PASSWORD_RECOVERY') markRecovery()
})
