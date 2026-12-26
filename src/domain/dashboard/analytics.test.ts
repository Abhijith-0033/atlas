import { describe, expect, it } from 'vitest'
import type { Entity } from '@/core/db'
import { toCsv } from '@/shared/lib/csv'
import { buildInsights, completedPerDay, computeMetrics, habitDaily, upcomingWorkload, type Data } from './analytics'

const b = { version: 1, createdAt: 0, updatedAt: 0, deletedAt: null }
const e = (id: string, o: Record<string, unknown>): Entity => ({ ...b, id, ...o })
const today = '2026-12-09'
const data: Data = {
  tasks: [
    e('t1', { status: 'not_started', dueDate: '2026-12-01', priority: 'high' }),
    e('t2', { status: 'completed', dueDate: today }),
    e('t3', { status: 'in_progress', dueDate: today, priority: 'low' }),
  ],
  notes: [e('n1', {})],
  notifications: [e('x1', { read: false }), e('x2', { read: true })],
  habits: [e('h1', { name: 'Read', kind: 'yes_no' }), e('h2', { name: 'Water', kind: 'numeric', target: 3 })],
  checkins: [
    e('c1', { habitId: 'h1', date: today, value: 1 }),
    e('c2', { habitId: 'h2', date: today, value: 2 }),
    e('c3', { habitId: 'h1', date: '2026-12-08', value: 1 }),
  ],
}

describe('analytics', () => {
  it('counts tasks, habits and unread alerts', () => {
    expect(computeMetrics(data, today)).toMatchObject({
      openTasks: 2,
      dueToday: 1,
      overdue: 1,
      completedTasks: 1,
      activeHabits: 2,
      unread: 1,
      notes: 1,
    })
  })
  it('counts habits that met their target per day', () => {
    const p = habitDaily(data, today, 3)
    expect(p.map((x) => x.value)).toEqual([0, 1, 1]) // water 2/3 does not count
  })
  it('lists open workload for the next days only', () => {
    expect(upcomingWorkload(data, today, 3).map((x) => x.value)).toEqual([1, 0, 0])
  })
  it('only states insights backed by records', () => {
    expect(buildInsights(data, today).map((i) => i.id)).toEqual(['overdue', 'habit-week'])
    expect(buildInsights({ ...data, tasks: [], habits: [], checkins: [] }, today)).toEqual([])
  })
})

describe('completion trend', () => {
  it('counts tasks by the local day they were completed', () => {
    const at = (day: number) => new Date(2026, 11, day, 12).getTime()
    const d: Data = {
      ...data,
      tasks: [
        e('a', { status: 'completed', completedAt: at(9) }),
        e('b', { status: 'completed', completedAt: at(9) }),
        e('c', { status: 'completed', completedAt: at(8) }),
        e('d', { status: 'completed' }),
        e('f', { status: 'not_started', completedAt: at(9) }),
      ],
    }
    expect(completedPerDay(d, today, 3).map((x) => x.value)).toEqual([0, 1, 2]) // no completion time, or not completed: not counted
    expect(buildInsights(d, today).find((i) => i.id === 'tasks-week')?.text).toBe('You completed 3 tasks in the last 7 days.')
  })
})

describe('toCsv', () => {
  it('quotes values and neutralises formulas', () => {
    expect(toCsv([['a,b', 'say "hi"', '=SUM(A1)', 5, -2]])).toBe('"a,b","say ""hi""",\'=SUM(A1),5,-2')
  })
})
