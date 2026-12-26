import type { Entity } from '@/core/db'
import { APP_DEFAULTS } from '@/core/config/defaults'
import { addDays, toDateKey } from '@/shared/lib/date'
import { computeStats, targetOf } from '@/domain/habits/streaks'
import { inView } from '@/domain/tasks/views'

export interface Data {
  tasks: Entity[]
  notes: Entity[]
  habits: Entity[]
  checkins: Entity[]
  notifications: Entity[]
  goals?: Entity[]
  milestones?: Entity[]
}
export interface Point {
  label: string
  value: number
  date?: string
}
export interface Insight {
  id: string
  text: string
  go?: string
}

/** Every number on the dashboard comes from these pure functions over stored, non-deleted records. */
export function computeMetrics(d: Data, today: string) {
  const count = (v: 'open' | 'today' | 'overdue') => d.tasks.filter((t) => inView(v, t, today)).length
  return {
    openTasks: count('open'),
    dueToday: count('today'),
    overdue: count('overdue'),
    completedTasks: d.tasks.filter((t) => t.status === 'completed').length,
    activeHabits: d.habits.length,
    notes: d.notes.length,
    activeGoals: (d.goals ?? []).filter((g) => g.status === 'active').length,
    unread: d.notifications.filter((n) => !n.read).length,
  }
}

const sumOn = (checkins: Entity[], habitId: string, date: string) =>
  checkins.filter((c) => c.habitId === habitId && c.date === date).reduce((a, c) => a + Number(c.value), 0)

/** Habits that reached their target on each of the last `days` days. */
export function habitDaily(d: Data, today: string, days: number): Point[] {
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - (days - 1))
    return { date, label: date.slice(5), value: d.habits.filter((h) => sumOn(d.checkins, h.id, date) >= targetOf(h)).length }
  })
}

/** Tasks completed on each of the last `days` days (local calendar days), from the recorded completion time. Older completions have none. */
export function completedPerDay(d: Data, today: string, days: number): Point[] {
  const counts = new Map<string, number>()
  for (const t of d.tasks)
    if (t.status === 'completed' && typeof t.completedAt === 'number')
      counts.set(toDateKey(new Date(t.completedAt)), (counts.get(toDateKey(new Date(t.completedAt))) ?? 0) + 1)
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - (days - 1))
    return { date, label: date.slice(5), value: counts.get(date) ?? 0 }
  })
}

export function openByPriority(d: Data, today: string): Point[] {
  const open = d.tasks.filter((t) => inView('open', t, today))
  return (['urgent', 'high', 'normal', 'low'] as const).map((p) => ({
    label: p[0]!.toUpperCase() + p.slice(1),
    value: open.filter((t) => t.priority === p).length,
  }))
}

/** Open tasks due on each of the next `days` days, starting today. */
export function upcomingWorkload(d: Data, today: string, days: number): Point[] {
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i)
    return { date, label: date.slice(5), value: d.tasks.filter((t) => inView('open', t, today) && t.dueDate === date).length }
  })
}

export function buildInsights(
  d: Data,
  today: string,
  habitOpts: { graceDays: number; windowDays: number } = APP_DEFAULTS.habits,
): Insight[] {
  const out: Insight[] = []
  const m = computeMetrics(d, today)
  if (m.overdue > 0) out.push({ id: 'overdue', text: `${m.overdue} ${m.overdue === 1 ? 'task is' : 'tasks are'} overdue.`, go: 'tasks' })
  const done = completedPerDay(d, today, 14).map((p) => p.value)
  const prevDone = done.slice(0, 7).reduce((a, b) => a + b, 0)
  const curDone = done.slice(7).reduce((a, b) => a + b, 0)
  if (curDone + prevDone > 0)
    out.push({
      id: 'tasks-week',
      go: 'tasks',
      text: `You completed ${curDone} ${curDone === 1 ? 'task' : 'tasks'} in the last 7 days${prevDone > 0 ? `, compared with ${prevDone} the week before` : ''}.`,
    })
  if (d.habits.length > 0) {
    const days = habitDaily(d, today, 14).map((p) => p.value)
    const prev = days.slice(0, 7).reduce((a, b) => a + b, 0),
      cur = days.slice(7).reduce((a, b) => a + b, 0)
    if (prev + cur > 0) {
      const pct = (n: number) => Math.round((100 * n) / (d.habits.length * 7))
      const diff = pct(cur) - pct(prev)
      out.push({
        id: 'habit-week',
        go: 'habits',
        text: `Habit completion was ${pct(cur)}% over the last 7 days, ${diff > 0 ? `up from ${pct(prev)}%` : diff < 0 ? `down from ${pct(prev)}%` : 'the same as the week before'}.`,
      })
    }
    const best = d.habits
      .map((h) => ({
        h,
        s: computeStats(
          d.checkins.filter((c) => c.habitId === h.id).map((c) => ({ date: String(c.date), value: Number(c.value) })),
          targetOf(h),
          today,
          today,
          { graceDays: habitOpts.graceDays, windowDays: habitOpts.windowDays },
        ),
      }))
      .sort((a, b) => b.s.current - a.s.current)[0]
    if (best && best.s.current >= APP_DEFAULTS.dashboard.streakInsightMin)
      out.push({ id: 'streak', go: 'habits', text: `${String(best.h.name)} is on a ${best.s.current}-day streak.` })
  }
  return out
}
