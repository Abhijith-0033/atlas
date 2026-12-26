import { describe, expect, it } from 'vitest'
import { completedThisWeek, isHabitDueOn, isWeekday, scheduleLabel } from './schedule'

describe('flexible habit schedule', () => {
  it('detects weekdays vs weekends', () => {
    expect(isWeekday('2026-12-18')).toBe(true) // Friday
    expect(isWeekday('2026-12-19')).toBe(false) // Saturday
    expect(isWeekday('2026-12-20')).toBe(false) // Sunday
    expect(isHabitDueOn({ schedule: 'weekdays' }, '2026-12-20')).toBe(false)
    expect(isHabitDueOn({ schedule: 'weekdays' }, '2026-12-21')).toBe(true)
    expect(isHabitDueOn({ schedule: 'daily' }, '2026-12-20')).toBe(true)
  })

  it('counts completed days this week ignoring skipped days', () => {
    const checkins = [
      { habitId: 'h1', date: '2026-12-14', value: 1 },
      { habitId: 'h1', date: '2026-12-15', value: 1 },
      { habitId: 'h1', date: '2026-12-16', value: 0, skipped: true },
    ]
    expect(completedThisWeek(checkins, 'h1', '2026-12-20', 1)).toBe(2)
    expect(scheduleLabel({ schedule: 'times_per_week', weeklyTarget: 3 })).toBe('3× / week')
  })
})
