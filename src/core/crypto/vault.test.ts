import { describe, expect, it } from 'vitest'
import {
  changePassword,
  createVault,
  decryptBytes,
  decryptJson,
  encryptBytes,
  encryptJson,
  randomBytes,
  rotateRecoveryKey,
  unlockWithBiometric,
  wrapForBiometric,
  fromBase32,
  toBase32,
  unlockWithPassword,
  unlockWithRecovery,
} from './vault'

const FAST = 1000 // production uses APP_DEFAULTS.vault.pbkdf2Iterations

describe('vault', () => {
  it('round-trips with the password and with the recovery key', async () => {
    const { record, recoveryKey, key } = await createVault('correct horse battery', FAST)
    const blob = await encryptJson(key, { title: 'Plan', body: 'secret' })
    expect(blob).not.toContain('secret')
    expect(await decryptJson(await unlockWithPassword(record, 'correct horse battery'), blob)).toEqual({ title: 'Plan', body: 'secret' })
    expect(await decryptJson(await unlockWithRecovery(record, recoveryKey.toLowerCase()), blob)).toEqual({ title: 'Plan', body: 'secret' })
  })
  it('rejects a wrong password and a wrong recovery key', async () => {
    const { record } = await createVault('correct horse battery', FAST)
    await expect(unlockWithPassword(record, 'wrong password!!')).rejects.toBeTruthy()
    await expect(unlockWithRecovery(record, 'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA')).rejects.toBeTruthy()
  })
  it('detects tampering and never reuses an IV', async () => {
    const { key } = await createVault('correct horse battery', FAST)
    const a = await encryptJson(key, { x: 1 }),
      b = await encryptJson(key, { x: 1 })
    expect(a).not.toBe(b)
    const bad = a.slice(0, -4) + (a.endsWith('AAAA') ? 'BBBB' : 'AAAA')
    await expect(decryptJson(key, bad)).rejects.toBeTruthy()
  })
  it('encodes recovery keys losslessly', () => {
    const bytes = Uint8Array.from({ length: 20 }, (_, i) => i * 13 + 7)
    expect([...fromBase32(toBase32(bytes))]).toEqual([...bytes])
  })
})

describe('vault maintenance', () => {
  it('changes the password without touching existing notes', async () => {
    const { record, key, recoveryKey } = await createVault('first password long', FAST)
    const blob = await encryptJson(key, { title: 'kept' })
    const next = await changePassword(record, 'first password long', 'second password long', FAST)
    expect(next.salt).not.toBe(record.salt)
    expect(next.wrapRec).toBe(record.wrapRec)
    expect(await decryptJson(await unlockWithPassword(next, 'second password long'), blob)).toEqual({ title: 'kept' })
    expect(await decryptJson(await unlockWithRecovery(next, recoveryKey), blob)).toEqual({ title: 'kept' })
    await expect(unlockWithPassword(next, 'first password long')).rejects.toBeTruthy()
  })
  it('refuses to change the password with the wrong current password', async () => {
    const { record } = await createVault('first password long', FAST)
    await expect(changePassword(record, 'not the password!!', 'second password long', FAST)).rejects.toBeTruthy()
  })
  it('rotates the recovery key: the new one works and the old one stops', async () => {
    const { record, key, recoveryKey: oldKey } = await createVault('first password long', FAST)
    const blob = await encryptJson(key, { x: 1 })
    const { record: next, recoveryKey } = await rotateRecoveryKey(record, 'first password long')
    expect(recoveryKey).not.toBe(oldKey)
    expect(await decryptJson(await unlockWithRecovery(next, recoveryKey), blob)).toEqual({ x: 1 })
    await expect(unlockWithRecovery(next, oldKey)).rejects.toBeTruthy()
  })
  it('unlocks with a device secret and rejects a different one', async () => {
    const { record, key } = await createVault('first password long', FAST)
    const secret = randomBytes(32),
      salt = randomBytes(16)
    const wrapped = await wrapForBiometric(record, 'first password long', secret, salt)
    const blob = await encryptJson(key, { x: 2 })
    expect(await decryptJson(await unlockWithBiometric(wrapped, secret, salt), blob)).toEqual({ x: 2 })
    await expect(unlockWithBiometric(wrapped, randomBytes(32), salt)).rejects.toBeTruthy()
  })
})

describe('binary encryption', () => {
  it('round-trips bytes, hides content and never reuses an IV', async () => {
    const { key } = await createVault('first password long', FAST)
    const data = Uint8Array.from({ length: 5000 }, (_, i) => i % 251)
    const a = await encryptBytes(key, data.buffer),
      b = await encryptBytes(key, data.buffer)
    expect(a.length).toBe(12 + 5000 + 16)
    expect(a.slice(0, 12)).not.toEqual(b.slice(0, 12))
    expect(new Uint8Array(await decryptBytes(key, a.buffer))).toEqual(data)
  })
  it('detects tampering and the wrong key', async () => {
    const { key } = await createVault('first password long', FAST)
    const other = (await createVault('another password long', FAST)).key
    const sealed = await encryptBytes(key, new Uint8Array([1, 2, 3]).buffer)
    const bad = sealed.slice()
    bad[20] = bad[20]! ^ 1
    await expect(decryptBytes(key, bad.buffer)).rejects.toBeTruthy()
    await expect(decryptBytes(other, sealed.buffer)).rejects.toBeTruthy()
  })
})
