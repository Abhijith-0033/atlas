import { describe, expect, it } from 'vitest'
import { buildReport, formatChange, previousRange, rangeFor } from './report'

const at = (day: number, h = 12) => new Date(2026, 11, day, h).getTime()
const r = (id: string, o: Record<string, unknown>) => ({ id, ...o })
const data = {
  tasks: [
    r('t1', { title: 'A', status: 'completed', completedAt: at(9) }),
    r('t2', { title: 'B', status: 'completed', completedAt: at(1) }),
    r('t3', { title: 'Old', status: 'completed' }),
    r('t4', { title: 'C', status: 'not_started' }),
  ],
  habits: [r('h1', { name: 'Read', kind: 'yes_no', createdAt: at(1) })],
  checkins: ['2026-12-08', '2026-12-09', '2026-12-02'].map((date) => r(`c${date}`, { habitId: 'h1', date, value: 1 })),
  notes: [r('n1', { createdAt: at(9) })],
  goals: [r('g1', { status: 'achieved', achievedAt: at(9) })],
  milestones: [r('m1', { done: true, completedAt: at(8) })],
  focusSessions: [
    r('f1', { kind: 'focus', startedAt: at(9), actualSec: 1500 }),
    r('f2', { kind: 'shortBreak', startedAt: at(9), actualSec: 300 }),
  ],
}

describe('ranges', () => {
  it('builds the period and the one before it', () => {
    expect(rangeFor('week', '2026-12-09')).toEqual({ from: '2026-12-03', to: '2026-12-09' })
    expect(previousRange(rangeFor('week', '2026-12-09'))).toEqual({ from: '2026-11-26', to: '2026-12-02' })
    expect(previousRange(rangeFor('today', '2026-12-09'))).toEqual({ from: '2026-12-08', to: '2026-12-08' })
  })
})

describe('buildReport', () => {
  const week = buildReport(data, 'week', '2026-12-09')
  const m = (label: string) => week.metrics.find((x) => x.label === label)!
  it('counts only what is recorded in the period', () => {
    expect(m('Tasks completed')).toMatchObject({ value: 1, prev: 1 }) // t2 was completed in the previous period; t3 has no completion time
    expect(m('Focus minutes').value).toBe(25) // breaks excluded
    expect([m('Notes created').value, m('Milestones completed').value, m('Goals achieved').value]).toEqual([1, 1, 1])
  })
  it('computes habit completion from due habit-days', () => {
    expect(m('Habit completion').value).toBe(29) // 2 done of 7 days due (Dec 3-9)
    expect(week.tables[0]!.rows[0]).toEqual(['Read', '2', '7', '29%'])
  })
  it('lists completed tasks and formats changes', () => {
    expect(week.tables[1]!.rows).toEqual([['2026-12-09', 'A']])
    expect(formatChange(m('Tasks completed'))).toBe('no change')
    expect(formatChange(m('Notes created'))).toBe('+1')
    expect(formatChange(m('Habit completion'))).toBe('-21 pts') // previous period: 1 of 2 due days (50%)
    expect(formatChange({ ...m('Notes created'), prev: 1 })).toBe('no change')
  })
})
