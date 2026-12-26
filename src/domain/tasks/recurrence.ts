import { addDays } from '@/shared/lib/date'

export type Repeat = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly'
export interface RepeatRule {
  repeat: Repeat
  every?: number
  until?: string
}

const pad = (n: number) => String(n).padStart(2, '0')
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate() // m is 1-12

/** Day of month the series is anchored to, so Jan 31 -> Feb 28 -> Mar 31 instead of drifting to the 28th. */
export const anchorDayOf = (due: string) => Number(due.slice(8, 10))

/** Next due date after `due`, or null when the series ends. Dates are calendar days, so DST cannot move them. */
export function nextDue(rule: RepeatRule, due: string, anchorDay = anchorDayOf(due)): string | null {
  if (rule.repeat === 'none') return null
  const n = Math.max(1, Math.floor(rule.every ?? 1))
  let next: string
  if (rule.repeat === 'daily') next = addDays(due, n)
  else if (rule.repeat === 'weekly') next = addDays(due, 7 * n)
  else {
    const y = Number(due.slice(0, 4)),
      m = Number(due.slice(5, 7))
    const total = y * 12 + (m - 1) + (rule.repeat === 'monthly' ? n : 12 * n)
    const ny = Math.floor(total / 12),
      nm = (total % 12) + 1
    next = `${ny}-${pad(nm)}-${pad(Math.min(anchorDay, daysInMonth(ny, nm)))}`
  }
  return rule.until && next > rule.until ? null : next
}
