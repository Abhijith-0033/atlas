import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/core/db'
import { APP_DEFAULTS } from '@/core/config/defaults'
import { useAppSettings } from '@/core/settings/store'
import { useEntityMutations } from '@/core/createEntityModule'
import { vaultEntity } from '@/domain/entities'
import { enroll, explainBiometricError, platformAuthenticatorAvailable, readSecret } from './biometric'
import {
  changePassword,
  createVault,
  decryptBytes,
  decryptJson,
  encryptBytes,
  encryptJson,
  fromB64,
  rotateRecoveryKey,
  unlockWithBiometric,
  unlockWithPassword,
  unlockWithRecovery,
  vaultRecordSchema,
  wrapForBiometric,
} from './vault'

export type VaultStatus = 'loading' | 'none' | 'locked' | 'unlocked'
export interface VaultApi {
  status: VaultStatus
  /** Creates the vault and unlocks it. Returns the recovery key, which is shown once and never stored. */
  setup: (password: string) => Promise<string>
  unlock: (secret: string, kind: 'password' | 'recovery') => Promise<string | null>
  lock: () => void
  encrypt: (v: unknown) => Promise<string>
  decrypt: <T>(blob: string) => Promise<T>
  encryptBytes: (data: ArrayBuffer) => Promise<Uint8Array<ArrayBuffer>>
  decryptBytes: (data: ArrayBuffer) => Promise<ArrayBuffer>
  waitSeconds: number
  changePassword: (current: string, next: string) => Promise<string | null>
  /** Replaces the recovery key. Needs the password. Returns the new key, shown once, or an error. */
  newRecoveryKey: (password: string) => Promise<{ error: string } | { key: string }>
  biometric: { supported: boolean; enabled: boolean }
  enableBiometric: (password: string) => Promise<string | null>
  disableBiometric: () => Promise<void>
  unlockBiometric: () => Promise<string | null>
}
interface BiometricRecord {
  credentialId: string
  salt: string
  wrap: string
  vaultId: string
}
const Ctx = createContext<VaultApi | null>(null)

export function VaultProvider({ children }: { children: ReactNode }) {
  const m = useEntityMutations(vaultEntity)
  const rec = useLiveQuery(async () => (await db.vault.filter((r) => r.deletedAt === null).sortBy('createdAt'))[0] ?? null, [])
  const [key, setKey] = useState<CryptoKey | null>(null)
  const [fails, setFails] = useState(0)
  const [until, setUntil] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [bioSupported, setBioSupported] = useState(false)
  const bio = useLiveQuery(() => db.settings.get('vaultBiometric'), [])?.value as BiometricRecord | undefined
  useEffect(() => {
    void platformAuthenticatorAvailable().then(setBioSupported)
  }, [])
  const cfg = APP_DEFAULTS.vault
  const [settings] = useAppSettings()
  const autoLock = settings.notes.autoLockMinutes
  const lock = useCallback(() => setKey(null), [])

  useEffect(() => {
    // auto-lock after inactivity
    if (!key) return
    let timer = setTimeout(lock, autoLock * 60_000)
    const reset = () => {
      clearTimeout(timer)
      timer = setTimeout(lock, autoLock * 60_000)
    }
    const events = ['pointerdown', 'keydown', 'touchstart'] as const
    events.forEach((e) => addEventListener(e, reset))
    return () => {
      clearTimeout(timer)
      events.forEach((e) => removeEventListener(e, reset))
    }
  }, [key, lock, autoLock])
  useEffect(() => {
    if (until <= Date.now()) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [until])

  const blocked = () => (Date.now() < until ? `Too many attempts. Try again in ${Math.ceil((until - Date.now()) / 1000)} seconds.` : null)
  const registerFail = () => {
    const n = fails + 1
    setFails(n)
    if (n >= cfg.maxFailedAttempts) {
      setUntil(Date.now() + cfg.lockoutSeconds * 1000)
      setNow(Date.now())
      setFails(0)
    }
  }
  const keyRef = useRef(key)
  keyRef.current = key
  const api = useMemo<VaultApi>(
    () => ({
      status: rec === undefined ? 'loading' : rec === null ? 'none' : key ? 'unlocked' : 'locked',
      waitSeconds: Math.max(0, Math.ceil((until - now) / 1000)),
      lock,
      setup: async (password) => {
        const { record, recoveryKey, key: k } = await createVault(password)
        await m.createRecord({ label: 'Vault', data: JSON.stringify(record) })
        setKey(k)
        return recoveryKey
      },
      unlock: async (secret, kind) => {
        if (!rec) return 'No vault exists yet.'
        const wait = blocked()
        if (wait) return wait
        try {
          const parsed = vaultRecordSchema.parse(JSON.parse(String(rec.data)))
          setKey(await (kind === 'password' ? unlockWithPassword(parsed, secret) : unlockWithRecovery(parsed, secret)))
          setFails(0)
          return null
        } catch {
          registerFail()
          return kind === 'password' ? 'That password is not correct.' : 'That recovery key is not correct.'
        }
      },
      changePassword: async (current, next) => {
        if (!rec) return 'No vault exists yet.'
        if (next.length < cfg.minPasswordLength) return `Use at least ${cfg.minPasswordLength} characters.`
        const wait = blocked()
        if (wait) return wait
        let record
        try {
          record = await changePassword(vaultRecordSchema.parse(JSON.parse(String(rec.data))), current, next)
        } catch {
          registerFail()
          return 'Your current password is not correct.'
        }
        return (await m.update(rec, { label: 'Vault', data: JSON.stringify(record) })) ? null : 'The change was cancelled.'
      },
      newRecoveryKey: async (password) => {
        if (!rec) return { error: 'No vault exists yet.' }
        const wait = blocked()
        if (wait) return { error: wait }
        let out
        try {
          out = await rotateRecoveryKey(vaultRecordSchema.parse(JSON.parse(String(rec.data))), password)
        } catch {
          registerFail()
          return { error: 'That password is not correct.' }
        }
        return (await m.update(rec, { label: 'Vault', data: JSON.stringify(out.record) }))
          ? { key: out.recoveryKey }
          : { error: 'The change was cancelled.' }
      },
      biometric: { supported: bioSupported, enabled: !!bio && !!rec && bio.vaultId === rec.id },
      enableBiometric: async (password) => {
        if (!rec) return 'No vault exists yet.'
        const wait = blocked()
        if (wait) return wait
        const parsed = vaultRecordSchema.parse(JSON.parse(String(rec.data)))
        try {
          await unlockWithPassword(parsed, password)
        } catch {
          registerFail()
          return 'That password is not correct.'
        }
        try {
          const e = await enroll()
          const wrap = await wrapForBiometric(parsed, password, e.secret, fromB64(e.salt))
          await db.settings.put({
            key: 'vaultBiometric',
            value: { credentialId: e.credentialId, salt: e.salt, wrap, vaultId: rec.id } satisfies BiometricRecord,
          })
          return null
        } catch (err) {
          return explainBiometricError(err)
        }
      },
      disableBiometric: async () => {
        await db.settings.delete('vaultBiometric')
      },
      unlockBiometric: async () => {
        if (!bio || !rec || bio.vaultId !== rec.id) return 'Biometric unlock is not set up on this device.'
        try {
          setKey(await unlockWithBiometric(bio.wrap, await readSecret(bio.credentialId, bio.salt), fromB64(bio.salt)))
          return null
        } catch (err) {
          return explainBiometricError(err)
        }
      },
      encrypt: (v) => {
        if (!keyRef.current) throw new Error('Vault is locked')
        return encryptJson(keyRef.current, v)
      },
      encryptBytes: (d) => {
        if (!keyRef.current) throw new Error('Vault is locked')
        return encryptBytes(keyRef.current, d)
      },
      decryptBytes: (d) => {
        if (!keyRef.current) throw new Error('Vault is locked')
        return decryptBytes(keyRef.current, d)
      },
      decrypt: <T,>(blob: string) => {
        if (!keyRef.current) throw new Error('Vault is locked')
        return decryptJson<T>(keyRef.current, blob)
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rec, key, fails, until, now, lock, m, cfg.maxFailedAttempts, cfg.lockoutSeconds, bioSupported, bio],
  )
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useVault(): VaultApi {
  const c = useContext(Ctx)
  if (!c) throw new Error('useVault must be used inside <VaultProvider>')
  return c
}
