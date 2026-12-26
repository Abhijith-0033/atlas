import { addDays, toDateKey } from '@/shared/lib/date'

export type SessionLike = Record<string, unknown>
export interface DayPoint {
  label: string
  value: number
  date: string
}

/** Focus minutes per local day for the last `days` days, plus today's totals. Breaks are never counted. */
export function focusStats(sessions: SessionLike[], today: string, days: number) {
  const minutes = new Map<string, number>(),
    counts = new Map<string, number>()
  for (const s of sessions) {
    if (s.kind !== 'focus' || typeof s.startedAt !== 'number') continue
    const day = toDateKey(new Date(s.startedAt))
    minutes.set(day, (minutes.get(day) ?? 0) + Number(s.actualSec ?? 0) / 60)
    counts.set(day, (counts.get(day) ?? 0) + 1)
  }
  const series: DayPoint[] = Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - (days - 1))
    return { date, label: date.slice(5), value: Math.round(minutes.get(date) ?? 0) }
  })
  return { todayMin: Math.round(minutes.get(today) ?? 0), todaySessions: counts.get(today) ?? 0, series }
}
