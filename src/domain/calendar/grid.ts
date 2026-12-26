import { addDays, monthStart, weekdayOf } from '@/shared/lib/date'

export interface Cell {
  date: string
  inMonth: boolean
}

/** Six full weeks covering the month. `month` is 0-11; `weekStart` is 0 (Sunday) or 1 (Monday). */
/** The seven dates of the week containing `date`, starting on `weekStart` (0 Sunday, 1 Monday). */
export const weekOf = (date: string, weekStart: 0 | 1): string[] => {
  const start = addDays(date, -((weekdayOf(date) - weekStart + 7) % 7))
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function monthGrid(year: number, month: number, weekStart: 0 | 1): Cell[][] {
  const first = monthStart(year, month)
  const start = addDays(first, -((weekdayOf(first) - weekStart + 7) % 7))
  return Array.from({ length: 6 }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDays(start, w * 7 + d)
      return { date, inMonth: Number(date.slice(5, 7)) === month + 1 }
    }),
  )
}
