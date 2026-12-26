import { z } from 'zod'
import { APP_DEFAULTS } from '@/core/config/defaults'

/**
 * Envelope encryption.
 * - A random 256-bit data key (DEK) encrypts private notes (AES-GCM, fresh 96-bit IV each time).
 * - The DEK is stored only wrapped: once under a key derived from the password (PBKDF2-SHA256, random salt),
 *   once under a key derived from a random recovery key (HKDF-SHA256).
 * - Passwords, recovery keys and the unwrapped DEK are never stored. The session key is non-extractable and lives in memory.
 */
export const vaultRecordSchema = z.object({
  v: z.literal(1),
  iterations: z.number().int().min(1),
  salt: z.string(),
  recSalt: z.string(),
  wrapPw: z.string(),
  wrapRec: z.string(),
})
export type VaultRecord = z.infer<typeof vaultRecordSchema>

const subtle = () => globalThis.crypto.subtle
const rand = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n))
const text = new TextEncoder()
type Bytes = Uint8Array<ArrayBuffer>

export function toB64(b: Uint8Array): string {
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}
export const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export function toBase32(b: Uint8Array): string {
  let bits = 0,
    val = 0,
    out = ''
  for (const x of b) {
    val = ((val << 8) | x) & 0xffff
    bits += 8
    while (bits >= 5) {
      out += B32[(val >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  return bits > 0 ? out + B32[(val << (5 - bits)) & 31] : out
}
export function fromBase32(s: string): Bytes {
  const out: number[] = []
  let bits = 0,
    val = 0
  for (const ch of s) {
    const i = B32.indexOf(ch)
    if (i < 0) throw new Error('That recovery key is not valid.')
    val = ((val << 5) | i) & 0xffff
    bits += 5
    if (bits >= 8) {
      out.push((val >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Uint8Array.from(out)
}
const formatRecovery = (b: Uint8Array) =>
  toBase32(b)
    .match(/.{1,4}/g)!
    .join('-')
const normalizeRecovery = (s: string) => s.toUpperCase().replace(/[^A-Z2-7]/g, '')

async function passwordKek(password: string, salt: Bytes, iterations: number) {
  const base = await subtle().importKey('raw', text.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveKey'])
  return subtle().deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, [
    'wrapKey',
    'unwrapKey',
  ])
}
async function hkdfKek(bytes: Bytes, salt: Bytes, info: string) {
  const base = await subtle().importKey('raw', bytes, 'HKDF', false, ['deriveKey'])
  return subtle().deriveKey(
    { name: 'HKDF', salt, info: text.encode(info), hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey'],
  )
}
const recoveryKek = (bytes: Bytes, salt: Bytes) => hkdfKek(bytes, salt, 'atlas-vault-recovery')
const biometricKek = (secret: Bytes, salt: Bytes) => hkdfKek(secret, salt, 'atlas-vault-biometric')
async function wrap(dek: CryptoKey, kek: CryptoKey): Promise<string> {
  const iv = rand(12)
  const ct = new Uint8Array(await subtle().wrapKey('raw', dek, kek, { name: 'AES-GCM', iv }))
  return toB64(Uint8Array.from([...iv, ...ct]))
}
function unwrap(b64: string, kek: CryptoKey): Promise<CryptoKey> {
  const all = fromB64(b64)
  return subtle().unwrapKey('raw', all.slice(12), kek, { name: 'AES-GCM', iv: all.slice(0, 12) }, { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ])
}

export async function createVault(password: string, iterations: number = APP_DEFAULTS.vault.pbkdf2Iterations) {
  const dek = await subtle().generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
  const salt = rand(16),
    recSalt = rand(16),
    recBytes = rand(20)
  const kek = await passwordKek(password, salt, iterations)
  const record: VaultRecord = {
    v: 1,
    iterations,
    salt: toB64(salt),
    recSalt: toB64(recSalt),
    wrapPw: await wrap(dek, kek),
    wrapRec: await wrap(dek, await recoveryKek(recBytes, recSalt)),
  }
  return { record, recoveryKey: formatRecovery(recBytes), key: await unwrap(record.wrapPw, kek) }
}

export async function unlockWithPassword(rec: VaultRecord, password: string): Promise<CryptoKey> {
  return unwrap(rec.wrapPw, await passwordKek(password, fromB64(rec.salt), rec.iterations)) // AES-GCM rejects a wrong password
}
export async function unlockWithRecovery(rec: VaultRecord, recoveryKey: string): Promise<CryptoKey> {
  return unwrap(rec.wrapRec, await recoveryKek(fromBase32(normalizeRecovery(recoveryKey)), fromB64(rec.recSalt)))
}

export async function encryptJson(key: CryptoKey, value: unknown): Promise<string> {
  const iv = rand(12)
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, key, text.encode(JSON.stringify(value))))
  return toB64(Uint8Array.from([...iv, ...ct]))
}
export async function decryptJson<T>(key: CryptoKey, blob: string): Promise<T> {
  const all = fromB64(blob)
  const pt = await subtle().decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12))
  return JSON.parse(new TextDecoder().decode(pt)) as T
}

/** The data key, extractable, only for the instant it is re-wrapped. Always requires the password, never the session key. */
async function unwrapForRewrap(rec: VaultRecord, password: string): Promise<CryptoKey> {
  const kek = await passwordKek(password, fromB64(rec.salt), rec.iterations)
  const all = fromB64(rec.wrapPw)
  return subtle().unwrapKey('raw', all.slice(12), kek, { name: 'AES-GCM', iv: all.slice(0, 12) }, { name: 'AES-GCM' }, true, [
    'encrypt',
    'decrypt',
  ])
}

/** New password, same data key: existing notes are untouched. A fresh salt is used. The recovery key keeps working. */
export async function changePassword(
  rec: VaultRecord,
  oldPassword: string,
  newPassword: string,
  iterations: number = APP_DEFAULTS.vault.pbkdf2Iterations,
): Promise<VaultRecord> {
  const dek = await unwrapForRewrap(rec, oldPassword)
  const salt = rand(16)
  return { ...rec, iterations, salt: toB64(salt), wrapPw: await wrap(dek, await passwordKek(newPassword, salt, iterations)) }
}

/** Replaces the recovery key. The old one stops working once this record is saved. */
export async function rotateRecoveryKey(rec: VaultRecord, password: string): Promise<{ record: VaultRecord; recoveryKey: string }> {
  const dek = await unwrapForRewrap(rec, password)
  const bytes = rand(20),
    recSalt = rand(16)
  return {
    record: { ...rec, recSalt: toB64(recSalt), wrapRec: await wrap(dek, await recoveryKek(bytes, recSalt)) },
    recoveryKey: formatRecovery(bytes),
  }
}

/** Wraps the data key under a secret that only this device's authenticator can produce (WebAuthn PRF). Stored on this device only. */
export async function wrapForBiometric(rec: VaultRecord, password: string, secret: Bytes, salt: Bytes): Promise<string> {
  return wrap(await unwrapForRewrap(rec, password), await biometricKek(secret, salt))
}
export async function unlockWithBiometric(wrapBio: string, secret: Bytes, salt: Bytes): Promise<CryptoKey> {
  return unwrap(wrapBio, await biometricKek(secret, salt))
}
export const randomBytes = (n: number): Bytes => rand(n)

/** Binary AES-GCM for attachments: output is a fresh 12-byte IV followed by the ciphertext and tag. */
export async function encryptBytes(key: CryptoKey, data: ArrayBuffer): Promise<Uint8Array<ArrayBuffer>> {
  const iv = rand(12)
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, key, data))
  const out = new Uint8Array(12 + ct.length) // not spread: attachments can be many megabytes
  out.set(iv)
  out.set(ct, 12)
  return out
}
export async function decryptBytes(key: CryptoKey, data: ArrayBuffer): Promise<ArrayBuffer> {
  const all = new Uint8Array(data)
  return subtle().decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12))
}
