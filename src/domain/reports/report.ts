import { addDays, daysBetween, toDateKey } from '@/shared/lib/date'
import { targetOf } from '../habits/streaks'

type Rec = { id: string } & Record<string, unknown>
export interface ReportData {
  tasks: Rec[]
  habits: Rec[]
  checkins: Rec[]
  notes: Rec[]
  goals: Rec[]
  milestones: Rec[]
  focusSessions: Rec[]
}
export interface Range {
  from: string
  to: string
}
export interface Metric {
  label: string
  value: number
  prev: number
  suffix: string
  definition: string
}
export interface ReportTable {
  title: string
  columns: string[]
  rows: string[][]
}
export interface Report {
  title: string
  range: Range
  prevRange: Range
  metrics: Metric[]
  tables: ReportTable[]
  notes: string[]
}
export type Period = 'today' | 'week' | 'month'

export const rangeFor = (period: Period, today: string): Range => ({
  from: period === 'today' ? today : addDays(today, period === 'week' ? -6 : -29),
  to: today,
})
/** The same number of days immediately before. */
export const previousRange = (r: Range): Range => {
  const len = daysBetween(r.from, r.to) + 1
  return { from: addDays(r.from, -len), to: addDays(r.from, -1) }
}

const dayOf = (ts: unknown) => (typeof ts === 'number' ? toDateKey(new Date(ts)) : null)
const within = (d: string | null, r: Range) => d !== null && d >= r.from && d <= r.to
const datesIn = (r: Range) => Array.from({ length: daysBetween(r.from, r.to) + 1 }, (_, i) => addDays(r.from, i))

/** Habit-days that were due (the habit existed and the day has started) and how many reached their target. */
function habitDays(d: ReportData, r: Range, today: string, perHabit?: Map<string, { done: number; due: number }>) {
  let done = 0,
    due = 0
  for (const h of d.habits) {
    const start = toDateKey(new Date(Number(h.createdAt))),
      target = targetOf(h)
    let hd = 0,
      hu = 0
    for (const date of datesIn(r)) {
      if (date > today || date < start) continue
      hu++
      if (d.checkins.filter((c) => c.habitId === h.id && c.date === date).reduce((a, c) => a + Number(c.value), 0) >= target) hd++
    }
    done += hd
    due += hu
    perHabit?.set(h.id, { done: hd, due: hu })
  }
  return { done, due }
}

function metricsFor(d: ReportData, r: Range, today: string) {
  const habits = habitDays(d, r, today)
  return {
    tasks: d.tasks.filter((t) => t.status === 'completed' && within(dayOf(t.completedAt), r)).length,
    habitPct: habits.due ? Math.round((100 * habits.done) / habits.due) : 0,
    focusMin: Math.round(
      d.focusSessions.filter((s) => s.kind === 'focus' && within(dayOf(s.startedAt), r)).reduce((a, s) => a + Number(s.actualSec ?? 0), 0) /
        60,
    ),
    notes: d.notes.filter((n) => within(dayOf(n.createdAt), r)).length,
    milestones: d.milestones.filter((m) => m.done && within(dayOf(m.completedAt), r)).length,
    goals: d.goals.filter((g) => g.status === 'achieved' && within(dayOf(g.achievedAt), r)).length,
  }
}

/** Every figure comes from stored records and is paired with the rule that produced it. */
export function buildReport(d: ReportData, period: Period, today: string): Report {
  const range = rangeFor(period, today),
    prevRange = previousRange(range)
  const cur = metricsFor(d, range, today),
    prev = metricsFor(d, prevRange, today)
  const metrics: Metric[] = [
    {
      label: 'Tasks completed',
      value: cur.tasks,
      prev: prev.tasks,
      suffix: '',
      definition:
        'Tasks whose recorded completion day falls in the period. Tasks completed before completion times were recorded are not counted.',
    },
    {
      label: 'Habit completion',
      value: cur.habitPct,
      prev: prev.habitPct,
      suffix: '%',
      definition:
        'Habit-days that reached the daily target, divided by habit-days due. A habit is due each day from the day it was created until today. Habits are treated as daily.',
    },
    {
      label: 'Focus minutes',
      value: cur.focusMin,
      prev: prev.focusMin,
      suffix: '',
      definition: 'Minutes in focus sessions (completed or ended early) that started in the period. Breaks are not counted.',
    },
    {
      label: 'Notes created',
      value: cur.notes,
      prev: prev.notes,
      suffix: '',
      definition: 'Notes whose creation day falls in the period and that are not in Trash today.',
    },
    {
      label: 'Milestones completed',
      value: cur.milestones,
      prev: prev.milestones,
      suffix: '',
      definition: 'Milestones ticked off in the period.',
    },
    { label: 'Goals achieved', value: cur.goals, prev: prev.goals, suffix: '', definition: 'Goals marked achieved in the period.' },
  ]
  const perHabit = new Map<string, { done: number; due: number }>()
  habitDays(d, range, today, perHabit)
  const done = d.tasks
    .filter((t) => t.status === 'completed' && within(dayOf(t.completedAt), range))
    .map((t) => [dayOf(t.completedAt)!, String(t.title)])
    .sort((a, b) => a[0]!.localeCompare(b[0]!))
    .slice(0, 50)
  return {
    title: period === 'today' ? 'Daily report' : period === 'week' ? 'Weekly report' : 'Monthly report',
    range,
    prevRange,
    metrics,
    tables: [
      {
        title: 'Habits',
        columns: ['Habit', 'Days done', 'Days due', 'Completion'],
        rows: d.habits.map((h) => {
          const x = perHabit.get(h.id) ?? { done: 0, due: 0 }
          return [String(h.name), String(x.done), String(x.due), x.due ? `${Math.round((100 * x.done) / x.due)}%` : '-']
        }),
      },
      { title: 'Tasks completed', columns: ['Day', 'Task'], rows: done },
    ],
    notes: [
      'Deleted items and items in Trash are not counted.',
      'All dates are your local calendar days.',
      'The previous period is the same number of days immediately before this one.',
    ],
  }
}

export const formatChange = (m: Metric): string => {
  const diff = m.value - m.prev
  return diff === 0 ? 'no change' : `${diff > 0 ? '+' : '-'}${Math.abs(diff)}${m.suffix === '%' ? ' pts' : ''}`
}
