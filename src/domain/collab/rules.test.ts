import { describe, expect, it } from 'vitest'
import { canEditSharedRecord, canSeeSharedRecord, formatHandle, normalizeUsername, validateUsername } from './rules'

describe('collaboration rules', () => {
  it('normalizes and validates usernames', () => {
    expect(normalizeUsername('  @Alex_99 ')).toBe('alex_99')
    expect(validateUsername('@alex_99')).toBeNull()
    expect(validateUsername('ab')).toBe('Use at least 3 characters')
    expect(validateUsername('bad-name!')).toBe('Use only lowercase letters, numbers, and underscores')
    expect(validateUsername('')).toBe('Username is required')
    expect(formatHandle('alex')).toBe('@alex')
  })

  it('enforces role and assignee access rules', () => {
    expect(canEditSharedRecord('editor', 'notes', false)).toBe(true)
    expect(canEditSharedRecord('viewer', 'notes', false)).toBe(false)
    expect(canEditSharedRecord('viewer', 'tasks', true)).toBe(true)
    expect(canEditSharedRecord('viewer', 'tasks', false)).toBe(false)

    expect(canSeeSharedRecord('pending', 'notes', 'editor', false)).toBe(false)
    expect(canSeeSharedRecord('accepted', 'notes', 'viewer', false)).toBe(true)
    expect(canSeeSharedRecord('accepted', 'tasks', 'viewer', false)).toBe(false)
    expect(canSeeSharedRecord('accepted', 'tasks', 'viewer', true)).toBe(true)
  })
})
