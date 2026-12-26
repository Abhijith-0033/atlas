import { useState, type FormEvent } from 'react'
import { useAuth } from '@/core/auth/AuthProvider'
import { useSignOut } from '@/core/auth/useSignOut'
import { exportAllData } from '@/core/backup'
import { validatePassword } from '@/domain/auth/rules'
import { DangerZone } from './DangerZone'
import { RestoreBackup } from './RestoreBackup'
import { UsernameSettings } from '@/shared/patterns/UsernameSettings'
import { useConfirm } from '@/shared/ui/ConfirmDialog'

export function AccountSettings() {
  const auth = useAuth()
  const confirm = useConfirm()
  const signOut = useSignOut()
  const [pw, setPw] = useState(''),
    [msg, setMsg] = useState<string | null>(null)
  const changePw = async (e: FormEvent) => {
    e.preventDefault()
    const problem = validatePassword(pw, auth.session?.user.email)
    if (problem) return setMsg(problem)
    setMsg((await auth.updatePassword(pw)) ?? 'Password updated.')
    setPw('')
  }
  return (
    <div>
      <h2>Data and account</h2>
      <UsernameSettings />
      <p>
        <button className="btn" onClick={() => void exportAllData()}>
          Export all my data (JSON)
        </button>
      </p>
      <RestoreBackup />
      <p className="note">
        The backup includes private notes as encrypted text only. Images stay on this device for now and are not included.
      </p>
      {auth.configured && auth.session && (
        <>
          <form onSubmit={changePw} noValidate>
            <div className="field">
              <label htmlFor="newpw">New account password</label>
              <input id="newpw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            </div>
            <button className="btn">Change password</button>
            {msg && <p role="status">{msg}</p>}
          </form>
          <p className="note">
            Atlas can sign out your other devices but cannot list each active session yet. Devices that receive push are listed under
            Notifications.
          </p>
          <p>
            <button
              className="btn"
              onClick={async () => {
                if (await confirm({ intent: 'revokeSessions', entity: 'sessions', name: 'others' })) await auth.signOut('others')
              }}
            >
              Sign out other devices
            </button>{' '}
            <button
              className="btn danger"
              onClick={async () => {
                if (await confirm({ intent: 'revokeSessions', entity: 'sessions', name: 'all' })) await signOut('global')
              }}
            >
              Sign out everywhere
            </button>
          </p>
        </>
      )}
      <DangerZone />
    </div>
  )
}
