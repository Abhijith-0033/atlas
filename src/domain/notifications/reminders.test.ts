import { describe, expect, it } from 'vitest'
import type { Entity } from '@/core/db'
import { notificationSettingsSchema } from './settingsSchema'
import { dueReminders, inQuietHours } from './reminders'

const base = { id: 'x', version: 1, createdAt: 0, updatedAt: 0, deletedAt: null }
const task = (o: Record<string, unknown>): Entity => ({ ...base, id: 't1', title: 'Pay rent', status: 'not_started', ...o })
const habit = (o: Record<string, unknown>): Entity => ({ ...base, id: 'h1', name: 'Read', kind: 'yes_no', ...o })
const settings = notificationSettingsSchema.parse({})
const run = (over: Record<string, unknown>) =>
  dueReminders({ today: '2026-12-09', nowHM: '10:00', settings, tasks: [], habits: [], checkins: [], existingKeys: new Set(), ...over })

describe('dueReminders', () => {
  it('waits for the summary time, then reminds once', () => {
    const t = [task({ dueDate: '2026-12-09' })]
    expect(run({ tasks: t, nowHM: '08:59' })).toHaveLength(0)
    const [d] = run({ tasks: t })
    expect(d?.kind).toBe('task_due')
    expect(run({ tasks: t, existingKeys: new Set([d!.key]) })).toHaveLength(0)
  })
  it('flags overdue tasks and ignores finished ones', () => {
    expect(run({ tasks: [task({ dueDate: '2026-12-01' })] })[0]?.kind).toBe('task_overdue')
    expect(run({ tasks: [task({ dueDate: '2026-12-01', status: 'completed' })] })).toHaveLength(0)
  })
  it('reminds only for habits not yet completed today', () => {
    const h = [habit({ reminderTime: '09:30' })]
    expect(run({ habits: h })).toHaveLength(1)
    expect(run({ habits: h, checkins: [{ ...base, habitId: 'h1', date: '2026-12-09', value: 1 }] })).toHaveLength(0)
  })
  it('stays silent during quiet hours, including overnight windows', () => {
    const quiet = notificationSettingsSchema.parse({ quiet: { enabled: true } })
    expect(inQuietHours('23:30', quiet.quiet)).toBe(true)
    expect(inQuietHours('06:59', quiet.quiet)).toBe(true)
    expect(inQuietHours('07:00', quiet.quiet)).toBe(false)
    expect(run({ settings: quiet, nowHM: '23:00', tasks: [task({ dueDate: '2026-12-09' })] })).toHaveLength(0)
  })
})
