import { describe, expect, it } from 'vitest'
import { localDateTime } from './tz'

describe('localDateTime', () => {
  it('converts across the date line and DST-free zones', () => {
    const t = new Date('2026-12-09T23:30:00Z')
    expect(localDateTime(t, 'Asia/Kolkata')).toEqual({ today: '2026-12-10', nowHM: '05:00' })
    expect(localDateTime(t, 'America/Los_Angeles')).toEqual({ today: '2026-12-09', nowHM: '15:30' })
  })
  it('rejects unknown zones so callers can fall back', () => {
    expect(() => localDateTime(new Date(), 'Not/AZone')).toThrow()
  })
})
