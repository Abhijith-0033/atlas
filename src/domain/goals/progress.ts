import { daysBetween, toDateKey } from '@/shared/lib/date'
import { computeStats, targetOf } from '../habits/streaks'

type Rec = { id: string } & Record<string, unknown>
export interface Progress {
  done: number
  total: number
  pct: number | null
  milestones: { done: number; total: number }
  tasks: { done: number; total: number }
}

/**
 * Progress is simply finished items over all items: a goal's milestones plus the tasks linked to it.
 * Cancelled tasks and links to deleted tasks are left out. With no items there is no percentage.
 * Linked habits are reported separately as consistency, never blended into this number.
 */
export function goalProgress(goal: Rec, milestones: Rec[], tasks: Rec[]): Progress {
  const ms = milestones.filter((m) => m.goalId === goal.id)
  const ids = new Set(Array.isArray(goal.taskIds) ? (goal.taskIds as string[]) : [])
  const ts = tasks.filter((t) => ids.has(t.id) && t.status !== 'cancelled')
  const md = ms.filter((m) => m.done).length
  const td = ts.filter((t) => t.status === 'completed').length
  const total = ms.length + ts.length,
    done = md + td
  return {
    done,
    total,
    pct: total ? Math.round((100 * done) / total) : null,
    milestones: { done: md, total: ms.length },
    tasks: { done: td, total: ts.length },
  }
}

/** Whole days from today to the target date (negative when past), or null when there is no date. */
export const daysLeft = (target: unknown, today: string): number | null =>
  typeof target === 'string' && target ? daysBetween(today, target) : null

export function habitConsistency(
  habit: Rec,
  checkins: Rec[],
  today: string,
  windowDays: number,
  graceDays: number,
): { current: number; windowPct: number } {
  const mine = checkins.filter((c) => c.habitId === habit.id).map((c) => ({ date: String(c.date), value: Number(c.value) }))
  const s = computeStats(mine, targetOf(habit), today, toDateKey(new Date(Number(habit.createdAt))), { graceDays, windowDays })
  return { current: s.current, windowPct: s.windowPct }
}
