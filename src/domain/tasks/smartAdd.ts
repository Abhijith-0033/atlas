import { addDays } from '@/shared/lib/date'
import type { Repeat } from './recurrence'

export interface ParsedTask {
  title: string
  dueDate?: string
  dueTime?: string
  repeat?: Repeat
  repeatEvery?: number
  priority?: 'low' | 'normal' | 'high' | 'urgent'
}

const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
}

function nextWeekday(today: string, targetDow: number): string {
  const d = new Date(`${today}T00:00:00`)
  const cur = d.getDay()
  let diff = (targetDow - cur + 7) % 7
  if (diff === 0) diff = 7
  return addDays(today, diff)
}

function parseClockTime(raw: string): string | undefined {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i.exec(raw.trim())
  if (!m) return undefined
  let h = Number(m[1])
  const min = m[2] ? Number(m[2]) : 0
  const ap = m[3]?.toLowerCase()
  if (min < 0 || min > 59) return undefined
  if (ap === 'pm' && h < 12) h += 12
  if (ap === 'am' && h === 12) h = 0
  if (!ap && (h < 0 || h > 23)) return undefined
  if (h < 0 || h > 23) return undefined
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

/** Parses natural-language task input like "call bank tomorrow 5pm", "pay rent every month", or "urgent dentist friday 2:30pm". */
export function parseSmartTask(input: string, today: string): ParsedTask {
  let text = input.trim()
  const out: ParsedTask = { title: text }
  if (!text) return out

  const take = (re: RegExp, fn: (m: RegExpExecArray) => void) => {
    const m = re.exec(text)
    if (!m) return
    fn(m)
    text = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).replace(/\s{2,}/g, ' ').trim()
  }

  // Priority keywords
  take(/\b(urgent|p1|asap)\b/i, () => {
    out.priority = 'urgent'
  })
  if (!out.priority) {
    take(/\b(high priority|p2)\b/i, () => {
      out.priority = 'high'
    })
  }
  if (!out.priority) {
    take(/\b(low priority|p4)\b/i, () => {
      out.priority = 'low'
    })
  }

  // Repeat patterns
  take(/\bevery\s+(\d+)\s+(day|week|month|year)s?\b/i, (m) => {
    const n = Math.max(1, Number(m[1]))
    const unit = m[2]!.toLowerCase()
    out.repeat = unit === 'day' ? 'daily' : unit === 'week' ? 'weekly' : unit === 'month' ? 'monthly' : 'yearly'
    out.repeatEvery = n
  })
  if (!out.repeat) {
    take(/\b(every\s+day|daily)\b/i, () => {
      out.repeat = 'daily'
    })
  }
  if (!out.repeat) {
    take(/\b(every\s+week|weekly)\b/i, () => {
      out.repeat = 'weekly'
    })
  }
  if (!out.repeat) {
    take(/\b(every\s+month|monthly)\b/i, () => {
      out.repeat = 'monthly'
    })
  }
  if (!out.repeat) {
    take(/\b(every\s+year|yearly|annually)\b/i, () => {
      out.repeat = 'yearly'
    })
  }

  // Dates
  take(/\btomorrow\b/i, () => {
    out.dueDate = addDays(today, 1)
  })
  if (!out.dueDate) {
    take(/\btoday\b/i, () => {
      out.dueDate = today
    })
  }
  if (!out.dueDate) {
    take(/\bin\s+(\d+)\s+days?\b/i, (m) => {
      out.dueDate = addDays(today, Number(m[1]))
    })
  }
  if (!out.dueDate) {
    take(/\bnext\s+week\b/i, () => {
      out.dueDate = addDays(today, 7)
    })
  }
  if (!out.dueDate) {
    take(/\b(?:on\s+|next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|wed|thu|fri|sat)\b/i, (m) => {
      const dow = WEEKDAYS[m[1]!.toLowerCase()]
      if (dow !== undefined) out.dueDate = nextWeekday(today, dow)
    })
  }

  // Times ("at 5pm", "5:30pm", "17:00", "9am")
  take(/\b(?:at\s+)?(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i, (m) => {
    const parsed = parseClockTime(m[1]!)
    if (parsed) out.dueTime = parsed
  })
  if (!out.dueTime) {
    take(/\b(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/i, (m) => {
      out.dueTime = `${String(Number(m[1])).padStart(2, '0')}:${m[2]}`
    })
  }

  out.title = text.replace(/^[,.\-:\s]+|[,.\-:\s]+$/g, '').trim() || input.trim()
  return out
}

export function formatParsedSummary(p: ParsedTask): string {
  const parts: string[] = []
  if (p.dueDate) parts.push(`Due ${p.dueDate}`)
  if (p.dueTime) parts.push(`at ${p.dueTime}`)
  if (p.repeat && p.repeat !== 'none') {
    parts.push(p.repeatEvery && p.repeatEvery > 1 ? `every ${p.repeatEvery} (${p.repeat})` : p.repeat)
  }
  if (p.priority) parts.push(`${p.priority} priority`)
  return parts.join(' · ')
}
