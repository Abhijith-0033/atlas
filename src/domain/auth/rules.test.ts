import { describe, expect, it } from 'vitest'
import { isUnverifiedMessage, parseAuthCallback, stripCallbackParams, validatePassword } from './rules'

describe('validatePassword', () => {
  it('requires 8 to 72 bytes', () => {
    expect(validatePassword('short')).toMatch(/at least 8/)
    expect(validatePassword('x1'.repeat(40))).toMatch(/72/)
    expect(validatePassword('correct horse battery')).toBeNull()
  })
  it('rejects very common, repeated and email-based passwords', () => {
    expect(validatePassword('Password123')).toMatch(/common/)
    expect(validatePassword('aaaaaaaaa')).toMatch(/repeated/)
    expect(validatePassword('abhijith-2026', 'abhijith@example.com')).toMatch(/email address/)
  })
  it('ignores short email names', () => {
    expect(validatePassword('tomato-pencil-42', 'ab@example.com')).toBeNull()
  })
})

describe('parseAuthCallback', () => {
  it('detects the one-time code from a PKCE link', () => {
    expect(parseAuthCallback('?code=abc123', '')).toEqual({ kind: 'code' })
  })
  it('turns auth service errors into plain messages, from the query or the hash', () => {
    const expired = parseAuthCallback(
      '',
      '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
    )
    expect(expired).toEqual({ kind: 'error', message: 'That link has expired. Request a new one.' })
    expect(parseAuthCallback('?error=access_denied&error_description=Token+already+used', '')).toMatchObject({
      kind: 'error',
      message: expect.stringMatching(/no longer valid/),
    })
    expect(parseAuthCallback('?error=server_error', '')).toMatchObject({
      kind: 'error',
      message: expect.stringMatching(/could not be used/),
    })
  })
  it('ignores ordinary addresses, including page hashes', () => {
    expect(parseAuthCallback('', '')).toEqual({ kind: 'none' })
    expect(parseAuthCallback('?tab=1', '#tasks')).toEqual({ kind: 'none' })
  })
})

describe('stripCallbackParams', () => {
  it('removes the code and error details but keeps other parameters and page hashes', () => {
    expect(stripCallbackParams('?a=1&code=abc&error=x', '#tasks')).toEqual({ search: '?a=1', hash: '#tasks' })
    expect(stripCallbackParams('?code=abc', '')).toEqual({ search: '', hash: '' })
  })
  it('clears hashes that carry auth details', () => {
    expect(stripCallbackParams('', '#error=access_denied&error_code=otp_expired').hash).toBe('')
    expect(stripCallbackParams('', '#access_token=abc&type=recovery').hash).toBe('')
  })
})

describe('isUnverifiedMessage', () => {
  it('recognises the unconfirmed-email error', () => {
    expect(isUnverifiedMessage('Email not confirmed')).toBe(true)
    expect(isUnverifiedMessage('Invalid login credentials')).toBe(false)
  })
})
