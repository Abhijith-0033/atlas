/** Pure helpers for the monthly Daily Journal (Diary) feature. No React, no storage. */

export interface MoodOption {
  emoji: string
  label: string
}

export const MOOD_OPTIONS: readonly MoodOption[] = [
  { emoji: '', label: 'None' },
  { emoji: '😊', label: 'Happy' },
  { emoji: '😄', label: 'Excited' },
  { emoji: '😌', label: 'Calm' },
  { emoji: '😐', label: 'Neutral' },
  { emoji: '😔', label: 'Sad' },
  { emoji: '😤', label: 'Angry' },
  { emoji: '😰', label: 'Anxious' },
  { emoji: '😴', label: 'Tired' },
  { emoji: '🥰', label: 'Loved' },
  { emoji: '🤒', label: 'Sick' },
  { emoji: '💪', label: 'Motivated' },
]

export interface MonthSummary {
  month: string // "YYYY-MM"
  entryCount: number
  goalCount: number
}

export function monthKeyOf(dateKey: string): string {
  return dateKey.slice(0, 7)
}

export function parseMonth(month: string): { year: number; month: number } {
  const [y, m] = month.split('-').map(Number)
  return { year: y || 2026, month: m || 1 }
}

export function formatMonthKey(year: number, month1Based: number): string {
  return `${String(year).padStart(4, '0')}-${String(month1Based).padStart(2, '0')}`
}

export function shiftMonth(month: string, delta: number): string {
  const p = parseMonth(month)
  const d = new Date(p.year, p.month - 1 + delta, 1)
  return formatMonthKey(d.getFullYear(), d.getMonth() + 1)
}

export function daysInMonth(month: string): number {
  const p = parseMonth(month)
  return new Date(p.year, p.month, 0).getDate()
}

export function dateKeyForDay(month: string, day: number): string {
  return `${month}-${String(day).padStart(2, '0')}`
}

export function formatMonthLabel(month: string, locale = 'en'): string {
  const p = parseMonth(month)
  return new Date(p.year, p.month - 1, 1).toLocaleDateString(locale, { month: 'long', year: 'numeric' })
}

export function formatMonthName(month: string, locale = 'en'): string {
  const p = parseMonth(month)
  return new Date(p.year, p.month - 1, 1).toLocaleDateString(locale, { month: 'long' })
}

export function buildMonthSummaries(
  entries: readonly Record<string, unknown>[],
  goals: readonly Record<string, unknown>[],
  currentMonth: string,
  minMonths = 6,
): MonthSummary[] {
  const set = new Set<string>([currentMonth])
  for (let i = 1; i < minMonths; i++) set.add(shiftMonth(currentMonth, -i))
  for (const e of entries) {
    if (typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date)) {
      const hasData = (typeof e.content === 'string' && e.content.trim().length > 0) || (typeof e.mood === 'string' && e.mood.length > 0)
      if (hasData) set.add(monthKeyOf(e.date))
    }
  }
  for (const g of goals) {
    if (typeof g.month === 'string' && /^\d{4}-\d{2}$/.test(g.month)) set.add(g.month)
  }

  return [...set]
    .filter((m) => m <= currentMonth)
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .map((month) => ({
      month,
      entryCount: entries.filter(
        (e) =>
          typeof e.date === 'string' &&
          monthKeyOf(e.date) === month &&
          ((typeof e.content === 'string' && e.content.trim().length > 0) || (typeof e.mood === 'string' && e.mood.length > 0)),
      ).length,
      goalCount: goals.filter((g) => g.month === month).length,
    }))
}

export function nextGoalStatus(current: number): 0 | 1 | 2 {
  if (current === 0) return 1
  if (current === 1) return 2
  return 0
}

export function dailyCompletionPoints(
  month: string,
  today: string,
  goalIds: readonly string[],
  logs: readonly Record<string, unknown>[],
): { label: string; value: number; future: boolean }[] {
  const total = daysInMonth(month)
  const idSet = new Set(goalIds)
  return Array.from({ length: total }, (_, idx) => {
    const day = idx + 1
    const dk = dateKeyForDay(month, day)
    const future = dk > today
    const done = future
      ? 0
      : logs.filter((l) => l.date === dk && typeof l.goalId === 'string' && idSet.has(l.goalId) && Number(l.status) === 1).length
    return { label: String(day), value: done, future }
  })
}
