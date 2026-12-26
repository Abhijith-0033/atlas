import { useState, type FormEvent } from 'react'
import { useVault } from '@/core/crypto/VaultProvider'
import { APP_DEFAULTS } from '@/core/config/defaults'
import { useConfirm } from '@/shared/ui/ConfirmDialog'
import { useToast } from '@/shared/ui/Toast'

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  autoComplete: string
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="password" autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

/** Password change, recovery key replacement and device biometric unlock. Each one re-checks the vault password. */
export function VaultSettings() {
  const vault = useVault()
  const confirm = useConfirm()
  const toast = useToast()
  const min = APP_DEFAULTS.vault.minPasswordLength
  const [cur, setCur] = useState(''),
    [next, setNext] = useState(''),
    [next2, setNext2] = useState('')
  const [pwMsg, setPwMsg] = useState<string | null>(null)
  const [recPw, setRecPw] = useState(''),
    [recKey, setRecKey] = useState<string | null>(null),
    [recMsg, setRecMsg] = useState<string | null>(null)
  const [bioPw, setBioPw] = useState(''),
    [bioMsg, setBioMsg] = useState<string | null>(null)

  const change = async (e: FormEvent) => {
    e.preventDefault()
    if (next !== next2) return setPwMsg('The new passwords do not match.')
    const err = await vault.changePassword(cur, next)
    setPwMsg(err ?? 'Vault password changed. Other devices will ask for the new password after they sync.')
    if (!err) {
      setCur('')
      setNext('')
      setNext2('')
    }
  }
  const rotate = async (e: FormEvent) => {
    e.preventDefault()
    const r = await vault.newRecoveryKey(recPw)
    if ('error' in r) return setRecMsg(r.error)
    setRecMsg(null)
    setRecKey(r.key)
    setRecPw('')
  }
  const enable = async (e: FormEvent) => {
    e.preventDefault()
    const err = await vault.enableBiometric(bioPw)
    setBioMsg(err ?? 'Biometric unlock is on for this device.')
    if (!err) setBioPw('')
  }
  const disable = async () => {
    if (!(await confirm({ intent: 'turnOff', entity: 'biometric unlock' }))) return
    await vault.disableBiometric()
    toast.push('Biometric unlock turned off')
  }
  return (
    <details className="more vault-settings">
      <summary>Vault settings</summary>
      <h3>Change vault password</h3>
      <form onSubmit={change} noValidate>
        <PasswordField id="vs-cur" label="Current password" value={cur} onChange={setCur} autoComplete="current-password" />
        <PasswordField
          id="vs-new"
          label={`New password (at least ${min} characters)`}
          value={next}
          onChange={setNext}
          autoComplete="new-password"
        />
        <PasswordField id="vs-new2" label="Confirm new password" value={next2} onChange={setNext2} autoComplete="new-password" />
        <button className="btn" disabled={!cur || !next}>
          Change password
        </button>
        {pwMsg && <p role="status">{pwMsg}</p>}
      </form>

      <h3>Replace recovery key</h3>
      {recKey ? (
        <div className="callout">
          <p>Your new recovery key. The old one no longer works. This is the only time it is shown.</p>
          <p className="recovery">{recKey}</p>
          <button className="btn" onClick={() => void navigator.clipboard?.writeText(recKey)}>
            Copy key
          </button>
          <button className="btn primary" onClick={() => setRecKey(null)}>
            I have saved it
          </button>
        </div>
      ) : (
        <form onSubmit={rotate} noValidate>
          <PasswordField id="vs-rec" label="Vault password" value={recPw} onChange={setRecPw} autoComplete="current-password" />
          <button className="btn" disabled={!recPw}>
            Create a new recovery key
          </button>
          {recMsg && (
            <p className="err" role="alert">
              {recMsg}
            </p>
          )}
        </form>
      )}

      <h3>Unlock with biometrics</h3>
      {!vault.biometric.supported ? (
        <p className="note">This device has no fingerprint, face or screen-lock verification that the browser can use for this.</p>
      ) : vault.biometric.enabled ? (
        <p>
          <button className="btn" onClick={() => void disable()}>
            Turn off biometric unlock
          </button>
        </p>
      ) : (
        <form onSubmit={enable} noValidate>
          <p className="note">
            Uses your device's fingerprint, face or screen lock. Your password still works, and it is needed to turn this on. Some browsers
            cannot do this for encrypted data and will tell you so.
          </p>
          <PasswordField id="vs-bio" label="Vault password" value={bioPw} onChange={setBioPw} autoComplete="current-password" />
          <button className="btn" disabled={!bioPw}>
            Turn on biometric unlock
          </button>
        </form>
      )}
      {bioMsg && <p role="status">{bioMsg}</p>}
    </details>
  )
}
