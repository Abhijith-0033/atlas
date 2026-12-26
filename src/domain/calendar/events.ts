import type { Data } from '../dashboard/analytics'
import { targetOf } from '../habits/streaks'
import { toDateKey } from '@/shared/lib/date'

export type Layers = { tasks: boolean; goals: boolean; habits: boolean; reminders: boolean }
export interface DayEvent {
  kind: 'task' | 'goal' | 'habit' | 'reminder'
  status: 'open' | 'done' | 'overdue' | 'missed'
  date: string
  title: string
  detail: string
  targetKey: 'tasks' | 'goals' | 'habits' | 'notifications'
}
export type Mark = 'task' | 'goal' | 'habit' | 'missed' | 'reminder'

const finished = (s: unknown) => s === 'completed' || s === 'cancelled'
const sumOn = (d: Data, habitId: string, date: string) =>
  d.checkins.filter((c) => c.habitId === habitId && c.date === date).reduce((a, c) => a + Number(c.value), 0)

/** Everything that belongs on one calendar day, from real records only. */
export function eventsForDay(d: Data, date: string, today: string, layers: Layers): DayEvent[] {
  const out: DayEvent[] = []
  const goalTitle = new Map((d.goals ?? []).map((g) => [g.id, String(g.title)]))
  if (layers.tasks)
    for (const t of d.tasks) {
      if (t.dueDate !== date) continue
      const status = t.status === 'completed' ? 'done' : !finished(t.status) && date < today ? 'overdue' : 'open'
      out.push({ kind: 'task', status, date, title: String(t.title), detail: String(t.status).replace('_', ' '), targetKey: 'tasks' })
    }
  if (layers.goals) {
    for (const g of d.goals ?? []) {
      if (g.targetDate !== date) continue
      const status = g.status === 'achieved' ? 'done' : date < today ? 'overdue' : 'open'
      out.push({ kind: 'goal', status, date, title: String(g.title), detail: `Goal target · ${String(g.status)}`, targetKey: 'goals' })
    }
    for (const m of d.milestones ?? []) {
      if (m.dueDate !== date) continue
      out.push({
        kind: 'goal',
        status: m.done ? 'done' : date < today ? 'overdue' : 'open',
        date,
        title: String(m.title),
        detail: `Milestone of ${goalTitle.get(String(m.goalId)) ?? 'a goal'}`,
        targetKey: 'goals',
      })
    }
  }
  if (layers.habits)
    for (const h of d.habits) {
      if (date > today || date < toDateKey(new Date(h.createdAt))) continue
      const total = sumOn(d, h.id, date),
        target = targetOf(h)
      const progress = h.kind === 'yes_no' ? '' : `${total} / ${target} ${String(h.unit ?? '')}`.trim()
      const status = total >= target ? 'done' : date < today ? 'missed' : 'open'
      out.push({
        kind: 'habit',
        status,
        date,
        title: String(h.name),
        detail: status === 'done' ? progress || 'Done' : status === 'missed' ? progress || 'Missed' : progress || 'Not yet today',
        targetKey: 'habits',
      })
    }
  if (layers.reminders)
    for (const n of d.notifications)
      if (toDateKey(new Date(n.createdAt)) === date)
        out.push({
          kind: 'reminder',
          status: 'open',
          date,
          title: String(n.title),
          detail: String(n.body ?? ''),
          targetKey: 'notifications',
        })
  return out
}

/** Open work whose date has passed: tasks, goal targets and milestones. Used by the agenda so nothing slips out of sight. */
export function overdueItems(d: Data, today: string, layers: Layers): DayEvent[] {
  const dates = new Set<string>()
  if (layers.tasks) for (const t of d.tasks) if (typeof t.dueDate === 'string' && t.dueDate && t.dueDate < today) dates.add(t.dueDate)
  if (layers.goals) {
    for (const g of d.goals ?? []) if (typeof g.targetDate === 'string' && g.targetDate && g.targetDate < today) dates.add(g.targetDate)
    for (const m of d.milestones ?? []) if (typeof m.dueDate === 'string' && m.dueDate && m.dueDate < today) dates.add(m.dueDate)
  }
  const only = { tasks: layers.tasks, goals: layers.goals, habits: false, reminders: false }
  return [...dates].sort().flatMap((date) => eventsForDay(d, date, today, only).filter((e) => e.status === 'overdue'))
}

/** One marker per kind present, in a fixed order. Shapes differ per kind so color is never the only cue. */
export function marksFor(events: DayEvent[]): Mark[] {
  const has = (f: (e: DayEvent) => boolean) => events.some(f)
  return [
    has((e) => e.kind === 'task') && 'task',
    has((e) => e.kind === 'goal') && 'goal',
    has((e) => e.kind === 'habit' && e.status !== 'missed') && 'habit',
    has((e) => e.kind === 'habit' && e.status === 'missed') && 'missed',
    has((e) => e.kind === 'reminder') && 'reminder',
  ].filter(Boolean) as Mark[]
}
