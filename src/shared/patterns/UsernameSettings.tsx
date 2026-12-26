import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '@/core/auth/AuthProvider'
import { getMyProfile, saveMyProfile, type UserProfile } from '@/core/collab/collabApi'
import { formatHandle } from '@/domain/collab/rules'
import { useToast } from '@/shared/ui/Toast'

interface Props {
  compact?: boolean
  onSaved?: (profile: UserProfile) => void
}

/** Lets the signed-in user claim or update their unique @username so collaborators can invite them. */
export function UsernameSettings({ compact = false, onSaved }: Props) {
  const auth = useAuth()
  const toast = useToast()
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [current, setCurrent] = useState<UserProfile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!auth.configured || !auth.session) return
    void getMyProfile().then((p) => {
      if (p) {
        setCurrent(p)
        setUsername(p.username)
        setDisplayName(p.display_name)
      }
    })
  }, [auth.configured, auth.session])

  if (!auth.configured || !auth.session) return null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await saveMyProfile(username, displayName)
    setBusy(false)
    if (res.error) {
      setError(res.error)
      return
    }
    if (res.profile) {
      setCurrent(res.profile)
      setUsername(res.profile.username)
      setDisplayName(res.profile.display_name)
      toast.push(`Username saved: ${formatHandle(res.profile.username)}`)
      onSaved?.(res.profile)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className={compact ? undefined : 'callout'} style={{ marginBottom: compact ? 0 : 16 }}>
      {!compact && <h3 style={{ margin: 0 }}>Collaboration username</h3>}
      {!compact && (
        <p className="collab-help" style={{ margin: 0 }}>
          <strong>What is a username?</strong> Your unique public handle on Atlas (3–24 lowercase letters, numbers, or underscores, e.g.{' '}
          <code>@alex_dev</code>). It lets others invite you to collaborate on notes, tasks, goals, and habits without sharing your email.
          {current ? (
            <>
              {' '}
              Your current handle is <strong>{formatHandle(current.username)}</strong>.
            </>
          ) : null}
        </p>
      )}
      <div className="field" style={{ marginBottom: 12 }}>
        <label htmlFor={compact ? 'cu-username' : 'set-username'}>Username</label>
        <input
          id={compact ? 'cu-username' : 'set-username'}
          placeholder="e.g. alex_dev"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
      </div>
      <div className="field" style={{ marginBottom: 12 }}>
        <label htmlFor={compact ? 'cu-display' : 'set-display'}>Display name (optional)</label>
        <input
          id={compact ? 'cu-display' : 'set-display'}
          placeholder="e.g. Alex"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
        />
      </div>
      {error && (
        <p className="err" role="alert" style={{ margin: '0 0 8px' }}>
          {error}
        </p>
      )}
      <button type="submit" className="btn create sm" disabled={busy}>
        {busy ? 'Saving…' : current ? 'Update username' : 'Claim username'}
      </button>
    </form>
  )
}
