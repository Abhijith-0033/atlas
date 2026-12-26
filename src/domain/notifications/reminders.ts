// Pure and dependency-light on purpose: the server scheduler (supabase/functions/send-reminders) imports this same file.
import { inView } from '../tasks/views.ts'
import { targetOf } from '../habits/streaks.ts'
import type { NotificationSettings } from './settingsSchema.ts'

type Rec = { id: string } & Record<string, unknown>

export interface Draft {
  kind: 'task_due' | 'task_overdue' | 'habit_reminder'
  category: 'task' | 'habit'
  key: string
  title: string
  body: string
  targetKey: 'tasks' | 'habits'
  targetId: string
}
export const toMinutes = (hm: string) => {
  const [h, m] = hm.split(':').map(Number)
  return h! * 60 + m!
}

export function inQuietHours(nowHM: string, q: NotificationSettings['quiet']): boolean {
  if (!q.enabled) return false
  const n = toMinutes(nowHM),
    s = toMinutes(q.start),
    e = toMinutes(q.end)
  return s <= e ? n >= s && n < e : n >= s || n < e // overnight windows wrap past midnight
}

interface Input {
  today: string
  nowHM: string
  settings: NotificationSettings
  tasks: Rec[]
  habits: Rec[]
  checkins: Rec[]
  existingKeys: Set<string>
}

/** Pure: decides which reminders are due now. Keys are deterministic per record per day, so a reminder is never created twice. */
export function dueReminders(i: Input): Draft[] {
  const s = i.settings
  if (!s.enabled || inQuietHours(i.nowHM, s.quiet)) return []
  const now = toMinutes(i.nowHM),
    out: Draft[] = []
  const add = (d: Draft) => {
    if (!i.existingKeys.has(d.key)) out.push(d)
  }
  if (s.categories.task && now >= toMinutes(s.summaryTime)) {
    for (const t of i.tasks) {
      const base = { category: 'task' as const, targetKey: 'tasks' as const, targetId: t.id }
      if (inView('today', t, i.today))
        add({
          ...base,
          kind: 'task_due',
          key: `task_due:${t.id}:${i.today}`,
          title: `Due today: ${String(t.title)}`,
          body: 'Open Tasks to complete it.',
        })
      else if (inView('overdue', t, i.today))
        add({
          ...base,
          kind: 'task_overdue',
          key: `task_overdue:${t.id}:${i.today}`,
          title: `Overdue: ${String(t.title)}`,
          body: `It was due ${String(t.dueDate)}.`,
        })
    }
  }
  if (s.categories.habit) {
    for (const h of i.habits) {
      const at = h.reminderTime
      if (typeof at !== 'string' || !at || now < toMinutes(at)) continue
      const total = i.checkins.filter((c) => c.habitId === h.id && c.date === i.today).reduce((a, c) => a + Number(c.value), 0)
      if (total < targetOf(h))
        add({
          kind: 'habit_reminder',
          category: 'habit',
          key: `habit:${h.id}:${i.today}`,
          title: `Time for ${String(h.name)}`,
          body: 'Not logged yet today.',
          targetKey: 'habits',
          targetId: h.id,
        })
    }
  }
  return out
}
