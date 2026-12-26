import { addDays, daysBetween } from '../../shared/lib/date.ts'

/** Daily target: yes/no habits need one check-in, others use their configured target. */
export const targetOf = (h: Record<string, unknown>) => (h.kind === 'yes_no' ? 1 : Number(h.target) || 1)

export interface DayValue {
  date: string
  value: number
}
export interface StreakOptions {
  graceDays: number
  windowDays: number
}
export interface HabitStats {
  current: number
  longest: number
  completedDays: number
  missedDays: number
  completionPct: number
  windowPct: number
}

/**
 * Definitions:
 * - A day is complete when its summed value reaches the target.
 * - A streak is a run of complete days; up to `graceDays` consecutive missed days inside a run do not break it.
 * - The current streak counts back from the latest complete day and survives while today is still open
 *   (missed days between that day and today, not counting today, must not exceed graceDays).
 * - History is never rewritten: grace only changes how runs are read.
 */
export function computeStats(entries: DayValue[], target: number, today: string, startDate: string, opts: StreakOptions): HabitStats {
  const totals = new Map<string, number>()
  for (const e of entries) totals.set(e.date, (totals.get(e.date) ?? 0) + e.value)
  const done = [...totals]
    .filter(([, v]) => v >= target)
    .map(([d]) => d)
    .sort()
  const runs: number[] = []
  let prev: string | null = null
  for (const d of done) {
    if (prev !== null && daysBetween(prev, d) - 1 <= opts.graceDays) runs[runs.length - 1]! += 1
    else runs.push(1)
    prev = d
  }
  const last = done[done.length - 1]
  const alive = last !== undefined && daysBetween(last, today) - 1 <= opts.graceDays && last <= today
  const tracked = Math.max(1, daysBetween(startDate, today) + 1)
  const windowStart = addDays(today, -(opts.windowDays - 1))
  const inWindow = done.filter((d) => d >= windowStart && d <= today).length
  return {
    current: alive ? (runs[runs.length - 1] ?? 0) : 0,
    longest: Math.max(0, ...runs),
    completedDays: done.length,
    missedDays: Math.max(0, tracked - done.length),
    completionPct: Math.min(100, Math.round((100 * done.length) / tracked)),
    windowPct: Math.round((100 * inWindow) / Math.min(opts.windowDays, tracked)),
  }
}
