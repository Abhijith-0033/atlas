import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { clearRecovery, isRecovery, onRecoveryChange } from '@/core/adapters/authEvents'
import { supabase } from '@/core/adapters/supabase'
import { parseAuthCallback, stripCallbackParams } from '@/domain/auth/rules'

export interface Notice {
  tone: 'ok' | 'info' | 'error'
  message: string
}
interface AuthState {
  configured: boolean
  loading: boolean
  session: Session | null
  /** True after a reset link was used: the person must choose a new password before anything else. */
  recovering: boolean
  /** Outcome of following an email link, shown on the sign-in screen. */
  notice: Notice | null
  dismissNotice: () => void
  signIn: (email: string, password: string) => Promise<string | null>
  /** `needsVerification` is true when an email was sent (or, for an existing address, would have been): the screen says the same either way. */
  signUp: (email: string, password: string) => Promise<{ error: string | null; needsVerification: boolean }>
  signOut: (scope?: 'local' | 'global' | 'others') => Promise<void>
  updatePassword: (password: string) => Promise<string | null>
  /** Never says whether the address has an account, so it cannot be used to find out who is registered. */
  requestPasswordReset: (email: string) => Promise<string | null>
  resendVerification: (email: string) => Promise<string | null>
  completeRecovery: (password: string) => Promise<string | null>
}
const Ctx = createContext<AuthState | null>(null)
const RATE_LIMITED = 'Too many requests. Wait a minute and try again.'
const isRateLimit = (e: { status?: number; message: string } | null | undefined) =>
  !!e && (e.status === 429 || /rate limit|too many/i.test(e.message))
let callbackHandled = false // React StrictMode runs effects twice in development; a link is read once

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(!!supabase)
  const [notice, setNotice] = useState<Notice | null>(null)
  const recovering = useSyncExternalStore(onRecoveryChange, isRecovery)

  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    // coming back from an email link
    if (!supabase || callbackHandled) return
    const cb = parseAuthCallback(location.search, location.hash)
    if (cb.kind === 'none') return
    callbackHandled = true
    const clean = stripCallbackParams(location.search, location.hash)
    history.replaceState(null, '', location.pathname + clean.search + clean.hash)
    if (cb.kind === 'error') return setNotice({ tone: 'error', message: cb.message })
    void supabase.auth.getSession().then(({ data }) => {
      // the client finishes the code exchange while it starts; this resolves after it
      if (isRecovery()) return
      if (data.session) setNotice({ tone: 'ok', message: 'Your email is verified and you are signed in.' })
      else
        setNotice({
          tone: 'info',
          message:
            'This link was opened in a different browser from the one that asked for it, so it could not sign you in here. If you were verifying your email, it is verified: sign in below. If you were resetting your password, request a new link in this browser.',
        })
    })
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      configured: !!supabase,
      loading,
      session,
      recovering,
      notice,
      dismissNotice: () => setNotice(null),
      signIn: async (email, password) => (await supabase?.auth.signInWithPassword({ email, password }))?.error?.message ?? null,
      signUp: async (email, password) => {
        const r = await supabase?.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } })
        if (isRateLimit(r?.error)) return { error: RATE_LIMITED, needsVerification: false }
        if (r?.error) return { error: r.error.message, needsVerification: false }
        return { error: null, needsVerification: !r?.data.session }
      },
      signOut: async (scope = 'local') => {
        await supabase?.auth.signOut({ scope })
      },
      updatePassword: async (password) => (await supabase?.auth.updateUser({ password }))?.error?.message ?? null,
      requestPasswordReset: async (email) => {
        const r = await supabase?.auth.resetPasswordForEmail(email, { redirectTo: location.origin })
        return isRateLimit(r?.error) ? RATE_LIMITED : null
      },
      resendVerification: async (email) => {
        const r = await supabase?.auth.resend({ type: 'signup', email, options: { emailRedirectTo: location.origin } })
        return isRateLimit(r?.error) ? RATE_LIMITED : null
      },
      completeRecovery: async (password) => {
        const r = await supabase?.auth.updateUser({ password })
        if (r?.error) return r.error.message
        await supabase?.auth.signOut({ scope: 'others' }) // anyone else signed in with the old password is signed out
        clearRecovery()
        setNotice({ tone: 'ok', message: 'Your password was changed. Your other devices were signed out.' })
        return null
      },
    }),
    [loading, session, recovering, notice],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth(): AuthState {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth must be used inside <AuthProvider>')
  return c
}
