import { describe, expect, it } from 'vitest'
import { formatDateKey, formatDateTime, formatTime } from './dates'

describe('formatDateKey', () => {
  it('formats explicit styles', () => {
    expect(formatDateKey('2026-12-09', 'iso', 'en')).toBe('2026-12-09')
    expect(formatDateKey('2026-12-09', 'dmy', 'en')).toBe('09/12/2026')
    expect(formatDateKey('2026-12-09', 'mdy', 'en')).toBe('12/09/2026')
  })
  it('follows the locale for the system style, without time zone drift', () => {
    expect(formatDateKey('2026-12-09', 'system', 'en-US')).toBe('Dec 9, 2026')
    expect(formatDateKey('2026-01-01', 'system', 'en-US')).toBe('Jan 1, 2026')
  })
  it('leaves non-dates alone', () => {
    expect(formatDateKey('soon', 'dmy', 'en')).toBe('soon')
  })
})

describe('formatTime', () => {
  it('formats 24-hour and 12-hour clocks', () => {
    expect(formatTime('14:30', '24h', 'en-US')).toBe('14:30')
    expect(formatTime('14:30', '12h', 'en-US')).toMatch(/^2:30\s?PM$/i)
    expect(formatTime('00:05', '12h', 'en-US')).toMatch(/^12:05\s?AM$/i)
    expect(formatTime('later', '12h', 'en-US')).toBe('later')
  })
})

describe('formatDateTime', () => {
  it('formats both parts of a stored timestamp', () => {
    expect(formatDateTime('2026-12-09 14:30', 'dmy', '24h', 'en')).toBe('09/12/2026 14:30')
    expect(formatDateTime('2026-12-09', 'iso', '24h', 'en')).toBe('2026-12-09')
  })
})
