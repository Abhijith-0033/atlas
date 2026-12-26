import { useState, type FormEvent } from 'react'
import { useAuth } from '@/core/auth/AuthProvider'
import { validatePassword } from '@/domain/auth/rules'

/** Shown after someone follows a reset link: they must choose a new password before anything else. */
export function RecoveryScreen() {
  const auth = useAuth()
  const [pw, setPw] = useState(''),
    [pw2, setPw2] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const email = auth.session?.user.email ?? ''
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const problem = validatePassword(pw, email)
    if (problem) return setError(problem)
    if (pw !== pw2) return setError('The passwords do not match.')
    setBusy(true)
    setError(null)
    setError(await auth.completeRecovery(pw)) // on success the app opens
    setBusy(false)
  }
  return (
    <main className="auth">
      <form onSubmit={submit} noValidate className="auth-card">
        <h1>Choose a new password</h1>
        <p className="note">This also signs you out of your other devices.</p>
        <div className="field">
          <label htmlFor="rp1">New password</label>
          <input id="rp1" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="rp2">Confirm new password</label>
          <input id="rp2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          {error && (
            <span className="err" role="alert">
              {error}
            </span>
          )}
        </div>
        <button className="btn primary" style={{ width: '100%' }} disabled={busy || !pw}>
          Save new password
        </button>
      </form>
    </main>
  )
}
