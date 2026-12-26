import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import { useAuth } from '@/core/auth/AuthProvider'
import { isUnverifiedMessage, RESEND_COOLDOWN_SECONDS, validatePassword } from '@/domain/auth/rules'
import { useCooldown } from '@/shared/hooks/useCooldown'
import { Icon } from '@/shared/ui/Icon'

type Mode = 'in' | 'up' | 'forgot'
const emailSchema = z.string().trim().email('Enter a valid email address')
const TITLES: Record<Mode, string> = { in: 'Sign in to Atlas', up: 'Create your account', forgot: 'Reset your password' }

export function AuthScreen() {
  const auth = useAuth()
  const cooldown = useCooldown()
  const [mode, setMode] = useState<Mode>('in')
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<string | null>(null)
  const [verifyFor, setVerifyFor] = useState<string | null>(null) // an address we are waiting to hear back about
  const [unverified, setUnverified] = useState(false)
  const [busy, setBusy] = useState(false)

  const switchTo = (m: Mode) => {
    setMode(m)
    setMessage(null)
    setErrors({})
    setUnverified(false)
    setVerifyFor(null)
  }
  const resend = async (address: string) => {
    const err = await auth.resendVerification(address)
    setMessage(err ?? 'We sent another verification email. Check your spam folder if you do not see it.')
    if (!err) cooldown.start(RESEND_COOLDOWN_SECONDS)
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const email = emailSchema.safeParse(form.email)
    const next: Record<string, string> = {}
    if (!email.success) next.email = email.error.issues[0]!.message
    if (mode === 'up') {
      const p = validatePassword(form.password, form.email)
      if (p) next.password = p
    }
    if (mode === 'in' && !form.password) next.password = 'Enter your password'
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    const address = form.email.trim()
    if (mode === 'forgot') {
      const err = await auth.requestPasswordReset(address)
      setMessage(err ?? 'If an account exists for that email, a reset link is on its way. It can take a few minutes.')
      if (!err) cooldown.start(RESEND_COOLDOWN_SECONDS)
    } else if (mode === 'up') {
      const r = await auth.signUp(address, form.password)
      if (r.error) setMessage(r.error)
      else if (r.needsVerification) {
        setVerifyFor(address)
        setMessage(null)
        cooldown.start(RESEND_COOLDOWN_SECONDS)
      }
    } else {
      const err = await auth.signIn(address, form.password)
      setMessage(err)
      setUnverified(!!err && isUnverifiedMessage(err))
    }
    setBusy(false)
  }

  if (verifyFor)
    return (
      <main className="auth">
        <div className="auth-card">
          <h1>Check your email</h1>
          <p>
            We sent a verification link to <strong>{verifyFor}</strong>. Open it to finish creating your account, then sign in.
          </p>
          <p className="note">It can take a few minutes. Check your spam folder too.</p>
          {message && <p role="status">{message}</p>}
          <button className="btn" style={{ width: '100%' }} disabled={cooldown.remaining > 0} onClick={() => void resend(verifyFor)}>
            {cooldown.remaining > 0 ? `Resend email (${cooldown.remaining}s)` : 'Resend email'}
          </button>
          <p>
            <button className="link" onClick={() => switchTo('in')}>
              Back to sign in
            </button>
          </p>
        </div>
      </main>
    )

  return (
    <main className="auth">
      <form onSubmit={submit} noValidate className="auth-card">
        <div className="brand-row" style={{ padding: '0 0 12px', justifyContent: 'center' }}>
          <strong className="brand">
            <span className="brand-mark" aria-hidden="true">
              <Icon name="spark" size={18} />
            </span>
            Atlas
          </strong>
        </div>
        <h1 style={{ textAlign: 'center' }}>{TITLES[mode]}</h1>
        {auth.notice && (
          <p className={auth.notice.tone === 'error' ? 'err' : undefined} role={auth.notice.tone === 'error' ? 'alert' : 'status'}>
            {auth.notice.message}{' '}
            <button type="button" className="link" onClick={auth.dismissNotice}>
              Dismiss
            </button>
          </p>
        )}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          {errors.email && (
            <span className="err" role="alert">
              {errors.email}
            </span>
          )}
        </div>
        {mode !== 'forgot' && (
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            {errors.password && (
              <span className="err" role="alert">
                {errors.password}
              </span>
            )}
          </div>
        )}
        {message && <p role="status">{message}</p>}
        {unverified && (
          <p>
            <button type="button" className="btn" disabled={cooldown.remaining > 0} onClick={() => void resend(form.email.trim())}>
              {cooldown.remaining > 0 ? `Resend verification email (${cooldown.remaining}s)` : 'Resend verification email'}
            </button>
          </p>
        )}
        <button className="btn primary" style={{ width: '100%' }} disabled={busy || (mode === 'forgot' && cooldown.remaining > 0)}>
          {mode === 'in'
            ? 'Sign in'
            : mode === 'up'
              ? 'Create account'
              : cooldown.remaining > 0
                ? `Send again in ${cooldown.remaining}s`
                : 'Send reset link'}
        </button>
        {mode === 'in' && (
          <p>
            <button type="button" className="link" onClick={() => switchTo('forgot')}>
              Forgot password?
            </button>
          </p>
        )}
        <p>
          <button type="button" className="btn" style={{ width: '100%' }} onClick={() => switchTo(mode === 'in' ? 'up' : 'in')}>
            {mode === 'in' ? 'Create an account' : 'I already have an account'}
          </button>
        </p>
      </form>
    </main>
  )
}
