import { describe, expect, it } from 'vitest'
import {
  buildMonthSummaries,
  dailyCompletionPoints,
  dateKeyForDay,
  daysInMonth,
  nextGoalStatus,
  shiftMonth,
} from './diary'

describe('journal diary helpers', () => {
  it('computes days in month including leap years', () => {
    expect(daysInMonth('2024-02')).toBe(29)
    expect(daysInMonth('2026-02')).toBe(28)
    expect(daysInMonth('2026-12')).toBe(31)
  })

  it('shifts months across year boundaries', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  })

  it('cycles goal log status 0 -> 1 -> 2 -> 0', () => {
    expect(nextGoalStatus(0)).toBe(1)
    expect(nextGoalStatus(1)).toBe(2)
    expect(nextGoalStatus(2)).toBe(0)
  })

  it('builds month summaries sorted newest first and counts non-empty entries', () => {
    const entries = [
      { date: '2026-12-01', content: 'Great day', mood: '😊' },
      { date: '2026-12-02', content: '   ', mood: '' },
      { date: '2026-11-15', content: '', mood: '😌' },
    ]
    const goals = [{ month: '2026-12' }, { month: '2026-12' }]
    const list = buildMonthSummaries(entries, goals, '2026-12', 3)
    expect(list[0]).toEqual({ month: '2026-12', entryCount: 1, goalCount: 2 })
    expect(list[1]).toEqual({ month: '2026-11', entryCount: 1, goalCount: 0 })
    expect(list[2]).toEqual({ month: '2026-10', entryCount: 0, goalCount: 0 })
  })

  it('computes daily completion points and marks future days', () => {
    const pts = dailyCompletionPoints(
      '2026-12',
      '2026-12-02',
      ['g1', 'g2'],
      [
        { goalId: 'g1', date: dateKeyForDay('2026-12', 1), status: 1 },
        { goalId: 'g2', date: dateKeyForDay('2026-12', 1), status: 2 },
        { goalId: 'g1', date: dateKeyForDay('2026-12', 2), status: 1 },
        { goalId: 'g2', date: dateKeyForDay('2026-12', 2), status: 1 },
      ],
    )
    expect(pts[0]).toEqual({ label: '1', value: 1, future: false })
    expect(pts[1]).toEqual({ label: '2', value: 2, future: false })
    expect(pts[2]).toEqual({ label: '3', value: 0, future: true })
  })
})
