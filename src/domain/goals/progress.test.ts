import { describe, expect, it } from 'vitest'
import { daysLeft, goalProgress, habitConsistency } from './progress'

const r = (id: string, o: Record<string, unknown> = {}) => ({ id, ...o })

describe('goalProgress', () => {
  const goal = r('g1', { taskIds: ['t1', 't2', 't3', 'gone'] })
  it('counts milestones and linked tasks, skipping cancelled tasks and deleted links', () => {
    const p = goalProgress(
      goal,
      [r('m1', { goalId: 'g1', done: true }), r('m2', { goalId: 'g1', done: false }), r('m3', { goalId: 'other', done: true })],
      [
        r('t1', { status: 'completed' }),
        r('t2', { status: 'in_progress' }),
        r('t3', { status: 'cancelled' }),
        r('t9', { status: 'completed' }),
      ],
    )
    expect(p).toEqual({ done: 2, total: 4, pct: 50, milestones: { done: 1, total: 2 }, tasks: { done: 1, total: 2 } })
  })
  it('has no percentage without items', () => {
    expect(goalProgress(r('g2'), [], []).pct).toBeNull()
  })
})

describe('daysLeft and habit consistency', () => {
  it('counts days to the target, negative when overdue', () => {
    expect(daysLeft('2026-12-20', '2026-12-09')).toBe(11)
    expect(daysLeft('2026-12-01', '2026-12-09')).toBe(-8)
    expect(daysLeft('', '2026-12-09')).toBeNull()
  })
  it('reports streak and window percentage for a linked habit', () => {
    const h = r('h1', { kind: 'yes_no', createdAt: new Date(2026, 11, 1).getTime() })
    const c = ['2026-12-08', '2026-12-09'].map((date) => r(`c${date}`, { habitId: 'h1', date, value: 1 }))
    expect(habitConsistency(h, c, '2026-12-09', 30, 0).current).toBe(2)
  })
})
