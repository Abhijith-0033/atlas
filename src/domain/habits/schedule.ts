import { addDays } from '@/shared/lib/date'

export type HabitSchedule = 'daily' | 'weekdays' | 'times_per_week'

export function isWeekday(dateKey: string): boolean {
  const dow = new Date(`${dateKey}T00:00:00`).getDay()
  return dow >= 1 && dow <= 5
}

export function isHabitDueOn(habit: Record<string, unknown>, dateKey: string): boolean {
  const schedule = (habit.schedule as HabitSchedule | undefined) ?? 'daily'
  if (schedule === 'weekdays') return isWeekday(dateKey)
  return true
}

export function weekStartOf(dateKey: string): string {
  const d = new Date(`${dateKey}T00:00:00`)
  const dow = d.getDay() // 0 Sun..6 Sat
  const diff = dow === 0 ? -6 : 1 - dow // Monday start
  return addDays(dateKey, diff)
}

export function completedThisWeek(checkins: readonly Record<string, unknown>[], habitId: string, today: string, target: number): number {
  const start = weekStartOf(today)
  const totals = new Map<string, number>()
  for (const c of checkins) {
    if (c.habitId !== habitId || typeof c.date !== 'string') continue
    if (c.date < start || c.date > today) continue
    if (c.skipped) continue
    totals.set(c.date, (totals.get(c.date) ?? 0) + Number(c.value ?? 0))
  }
  let done = 0
  for (const val of totals.values()) if (val >= target) done++
  return done
}

export function scheduleLabel(habit: Record<string, unknown>): string {
  const s = (habit.schedule as HabitSchedule | undefined) ?? 'daily'
  if (s === 'weekdays') return 'Weekdays'
  if (s === 'times_per_week') return `${Number(habit.weeklyTarget ?? 3)}× / week`
  return 'Daily'
}
