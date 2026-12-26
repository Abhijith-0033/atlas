import { fromB64, randomBytes, toB64 } from './vault'

/**
 * Device unlock uses the WebAuthn PRF extension: the authenticator (Face ID, fingerprint, Windows Hello, a security key)
 * derives a secret only after the user verifies. That secret wraps the vault key on this device. Nothing here leaves the device.
 */
type Prf = { enabled?: boolean; results?: { first?: ArrayBuffer } }
const prfOf = (c: PublicKeyCredential) => (c.getClientExtensionResults() as { prf?: Prf }).prf

export const biometricApiPresent = () => typeof window !== 'undefined' && 'PublicKeyCredential' in window && !!navigator.credentials

export async function platformAuthenticatorAvailable(): Promise<boolean> {
  if (!biometricApiPresent()) return false
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
  } catch {
    return false
  }
}

export interface Enrollment {
  credentialId: string
  salt: string
  secret: Uint8Array<ArrayBuffer>
}

const needsUser = (e: unknown) => (e as { name?: string }).name === 'NotAllowedError'
export const explainBiometricError = (e: unknown) =>
  needsUser(e)
    ? 'Biometric check was cancelled or not allowed.'
    : e instanceof Error && e.message
      ? e.message
      : 'Biometric unlock is not available on this device.'

/** Creates a device credential and reads its PRF secret once. Throws if the device or browser cannot do PRF. */
export async function enroll(): Promise<Enrollment> {
  const created = (await navigator.credentials.create({
    publicKey: {
      challenge: randomBytes(32),
      rp: { name: 'Atlas' },
      timeout: 60_000,
      user: { id: randomBytes(16), name: 'vault', displayName: 'Atlas vault' },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      extensions: { prf: {} } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null
  if (!created || !prfOf(created)?.enabled) throw new Error('This device or browser cannot use biometrics to unlock encrypted notes.')
  const salt = randomBytes(16),
    id = new Uint8Array(created.rawId)
  const secret = await readSecret(toB64(id), toB64(salt))
  return { credentialId: toB64(id), salt: toB64(salt), secret }
}

/** Asks the user to verify, then returns the PRF secret for this credential and salt. */
export async function readSecret(credentialId: string, salt: string): Promise<Uint8Array<ArrayBuffer>> {
  const got = (await navigator.credentials.get({
    publicKey: {
      challenge: randomBytes(32),
      timeout: 60_000,
      userVerification: 'required',
      allowCredentials: [{ type: 'public-key', id: fromB64(credentialId) }],
      extensions: { prf: { eval: { first: fromB64(salt) } } } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null
  const first = got && prfOf(got)?.results?.first
  if (!first) throw new Error('The authenticator did not return a key. Use your password instead.')
  return new Uint8Array(first)
}
