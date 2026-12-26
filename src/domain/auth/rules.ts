/** Rules for choosing a password. Used at sign-up, after a reset and in the change-password form. Sign-in never applies them, so existing passwords keep working. */
const COMMON = new Set([
  'password',
  'password1',
  'password12',
  'password123',
  '12345678',
  '123456789',
  '1234567890',
  '11111111',
  '00000000',
  'qwertyui',
  'qwertyuiop',
  'qwerty123',
  'iloveyou',
  'letmein1',
  'welcome1',
  'abcd1234',
  'abc12345',
  'admin123',
  'passw0rd',
  'trustno1',
  'monkey123',
  'dragon123',
  'football1',
  'baseball1',
])
const MAX_BYTES = 72 // the limit of the hashing scheme the auth service uses

export function validatePassword(password: string, email?: string): string | null {
  if (password.length < 8) return 'Use at least 8 characters.'
  if (new TextEncoder().encode(password).length > MAX_BYTES) return 'Use 72 bytes or fewer (about 72 letters).'
  if (COMMON.has(password.toLowerCase())) return 'That password is very common. Choose something less guessable.'
  if (/^(.)\1+$/.test(password)) return 'Use more than one repeated character.'
  const name = email?.split('@')[0]?.toLowerCase()
  if (name && name.length >= 4 && password.toLowerCase().includes(name))
    return 'Do not include the first part of your email address in your password.'
  return null
}

export const isUnverifiedMessage = (message: string) => /not confirmed|not verified/i.test(message)
export const RESEND_COOLDOWN_SECONDS = 60

export type Callback = { kind: 'none' } | { kind: 'code' } | { kind: 'error'; message: string }
const parts = (s: string) => new URLSearchParams(s.replace(/^[?#]/, ''))

function callbackMessage(code: string | null, description: string | null): string {
  if (code === 'otp_expired' || /expired/i.test(description ?? '')) return 'That link has expired. Request a new one.'
  if (/already|used|invalid|denied/i.test(`${code ?? ''} ${description ?? ''}`))
    return 'That link is no longer valid. It may have already been used. Request a new one.'
  return 'That link could not be used. Request a new one.'
}

/**
 * Reads what the auth service put in the address when it sent someone back from an email link: a short one-time `code`
 * (PKCE), or an error such as an expired link. Errors can arrive in the query or the hash.
 */
export function parseAuthCallback(search: string, hash: string): Callback {
  const q = parts(search),
    h = parts(hash)
  const get = (k: string) => q.get(k) ?? h.get(k)
  if (get('error') || get('error_code')) return { kind: 'error', message: callbackMessage(get('error_code'), get('error_description')) }
  return q.get('code') ? { kind: 'code' } : { kind: 'none' }
}

const AUTH_KEYS = ['code', 'error', 'error_code', 'error_description', 'error_uri']
const AUTH_HASH_KEYS = ['error', 'error_code', 'error_description', 'access_token', 'refresh_token', 'expires_in', 'token_type', 'type']

/** The address without the one-time code or error details, so a reload or a copied URL cannot reuse or leak them. Page hashes like #tasks are kept. */
export function stripCallbackParams(search: string, hash: string): { search: string; hash: string } {
  const q = parts(search)
  AUTH_KEYS.forEach((k) => q.delete(k))
  const rest = q.toString()
  const h = parts(hash)
  return { search: rest ? `?${rest}` : '', hash: AUTH_HASH_KEYS.some((k) => h.has(k)) ? '' : hash }
}
