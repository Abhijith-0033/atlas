import { describe, expect, it } from 'vitest'
import { computeStats } from './streaks'

const days = (...d: string[]) => d.map((date) => ({ date, value: 1 }))
const opts = { graceDays: 0, windowDays: 30 }

describe('computeStats', () => {
  it('counts consecutive days ending today', () => {
    const s = computeStats(days('2026-12-07', '2026-12-08', '2026-12-09'), 1, '2026-12-09', '2026-12-01', opts)
    expect(s.current).toBe(3)
    expect(s.longest).toBe(3)
  })
  it('keeps the streak alive while today is still open', () => {
    expect(computeStats(days('2026-12-07', '2026-12-08'), 1, '2026-12-09', '2026-12-01', opts).current).toBe(2)
  })
  it('breaks after a missed day without grace and survives it with grace', () => {
    const e = days('2026-12-05', '2026-12-07', '2026-12-08')
    expect(computeStats(e, 1, '2026-12-08', '2026-12-01', opts).current).toBe(2)
    expect(computeStats(e, 1, '2026-12-08', '2026-12-01', { ...opts, graceDays: 1 }).current).toBe(3)
  })
  it('requires the target for numeric habits and sums same-day values', () => {
    const e = [
      { date: '2026-12-09', value: 3 },
      { date: '2026-12-09', value: 5 },
    ]
    expect(computeStats(e, 8, '2026-12-09', '2026-12-09', opts).completedDays).toBe(1)
    expect(computeStats(e.slice(0, 1), 8, '2026-12-09', '2026-12-09', opts).completedDays).toBe(0)
  })
  it('crosses month ends', () => {
    expect(computeStats(days('2026-11-30', '2026-12-01'), 1, '2026-12-01', '2026-11-28', opts).current).toBe(2)
  })
})
