import { describe, expect, it } from 'vitest'
import { decideSync } from './store'
import { migrateSettings, parseSettings } from './schema'

describe('settings', () => {
  it('fills safe defaults', () => {
    const s = parseSettings(undefined)
    expect(s.general).toEqual({
      theme: 'system',
      language: 'en',
      dateFormat: 'system',
      timeFormat: 'system',
      calendarView: 'month',
      weekStart: 1,
    })
    expect(s.habits.graceDays).toBe(0)
    expect(s.focus).toEqual({ focusMin: 25, shortBreakMin: 5, longBreakMin: 15, longEvery: 4, breakReminders: true })
  })
  it('keeps valid sections when another section is corrupt', () => {
    const s = parseSettings({ general: { theme: 'dark' }, habits: { graceDays: 99 }, notes: { maxAttachmentMb: 500 } })
    expect(s.general.theme).toBe('dark')
    expect(s.habits.graceDays).toBe(0)
    expect(s.notes.maxAttachmentMb).toBe(10) // above the administrator limit, so it falls back
  })
  it('treats old or missing versions as version 1', () => {
    expect(migrateSettings({ general: { theme: 'light' } }).version).toBeUndefined()
    expect(parseSettings({ general: { theme: 'light' } }).version).toBe(1)
    expect(migrateSettings('junk')).toEqual({})
  })
  it('decides which side wins a sync', () => {
    expect(decideSync(undefined, undefined)).toBe('none')
    expect(decideSync(5, undefined)).toBe('push')
    expect(decideSync(undefined, 5)).toBe('pull')
    expect(decideSync(5, 9)).toBe('pull')
    expect(decideSync(9, 5)).toBe('push')
    expect(decideSync(5, 5)).toBe('none')
  })
})
