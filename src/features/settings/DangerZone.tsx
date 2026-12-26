import { useState, type FormEvent } from 'react'
import { useAuth } from '@/core/auth/AuthProvider'
import { deleteAccount } from '@/core/auth/deleteAccount'
import { eraseLocalData, exportAllData } from '@/core/backup'
import { useConfirm } from '@/shared/ui/ConfirmDialog'
import { useToast } from '@/shared/ui/Toast'

/** The two irreversible actions, kept apart from everyday settings and always behind a typed confirmation. */
export function DangerZone() {
  const auth = useAuth()
  const confirm = useConfirm()
  const toast = useToast()
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const account = auth.configured && !!auth.session

  const erase = async () => {
    if (!(await confirm({ intent: 'permanentDelete', entity: 'device data', name: 'erase this device' }))) return
    await eraseLocalData()
    toast.push('Data on this device erased')
  }
  const remove = async (e: FormEvent) => {
    e.preventDefault()
    if (!password) return
    if (!(await confirm({ intent: 'permanentDelete', entity: 'account', name: 'delete my account' }))) return
    setBusy(true)
    setMessage(await deleteAccount(password))
    setBusy(false)
  }
  return (
    <div className="danger-zone">
      <h2>Danger zone</h2>
      <p className="note">
        {account
          ? 'Erasing this device removes the copy stored here. Your account keeps its data, which comes back the next time you sync. Changes not yet synced are lost.'
          : 'This removes every note, task, habit and file stored in this browser. There is no account copy, so it cannot be recovered.'}
      </p>
      <p>
        <button className="btn" onClick={() => void exportAllData()}>
          Download a backup first
        </button>{' '}
        <button className="btn danger" onClick={() => void erase()}>
          Erase data on this device
        </button>
      </p>
      {account && (
        <form onSubmit={remove} noValidate>
          <h3>Delete my account</h3>
          <p className="note">
            This permanently deletes your account and everything in it on the server: notes, private notes, tasks, habits, goals, files,
            settings and devices. It cannot be undone, and we cannot recover it. Download a backup first if you want to keep anything.
          </p>
          <div className="field">
            <label htmlFor="del-pw">Your account password</label>
            <input
              id="del-pw"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button className="btn danger" disabled={busy || !password}>
            {busy ? 'Deleting' : 'Delete my account'}
          </button>
          {message && (
            <p className="err" role="alert">
              {message}
            </p>
          )}
        </form>
      )}
    </div>
  )
}
