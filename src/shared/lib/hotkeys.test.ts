import { describe, expect, it } from 'vitest'
import { isModK, isTypingTarget, stepSequence } from './hotkeys'

const key = (k: string, o: Partial<Parameters<typeof isModK>[0]> = {}) => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...o,
})
const opts = { prefix: 'g', timeoutMs: 1000, targets: { t: 'tasks', n: 'notes' } }

describe('hotkeys', () => {
  it('matches Ctrl or Command with K only', () => {
    expect(isModK(key('k', { ctrlKey: true }))).toBe(true)
    expect(isModK(key('K', { metaKey: true }))).toBe(true)
    expect(isModK(key('k'))).toBe(false)
    expect(isModK(key('k', { ctrlKey: true, altKey: true }))).toBe(false)
  })
  it('never treats typing as a shortcut', () => {
    expect(isTypingTarget({ tagName: 'INPUT' })).toBe(true)
    expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true)
    expect(isTypingTarget({ tagName: 'BUTTON' })).toBe(false)
    expect(isTypingTarget(null)).toBe(false)
  })
  it('runs a sequence within the timeout and ignores it after', () => {
    let r = stepSequence({ pending: null, at: 0 }, 'g', 100, opts)
    expect(r.action).toBeNull()
    r = stepSequence(r.state, 't', 600, opts)
    expect(r.action).toBe('tasks')
    r = stepSequence(stepSequence({ pending: null, at: 0 }, 'g', 100, opts).state, 't', 2000, opts)
    expect(r.action).toBeNull()
  })
  it('drops unknown second keys', () => {
    const first = stepSequence({ pending: null, at: 0 }, 'g', 0, opts)
    expect(stepSequence(first.state, 'x', 10, opts)).toEqual({ state: { pending: null, at: 10 }, action: null })
  })
})
