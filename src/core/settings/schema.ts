import { z } from 'zod'
import { APP_DEFAULTS } from '../config/defaults'

export const SETTINGS_VERSION = 1
const L = APP_DEFAULTS.limits

/** User-level preferences. Every default and ceiling comes from config; sections validate independently so one bad value never resets the rest. */
export const appSettingsSchema = z.object({
  version: z.literal(1).default(1),
  general: z
    .object({
      theme: z.enum(['system', 'light', 'dark']).default('system'),
      language: z.enum(['en', 'es', 'fr']).default('en'),
      dateFormat: z.enum(['system', 'iso', 'dmy', 'mdy']).default('system'),
      timeFormat: z.enum(['system', '12h', '24h']).default('system'),
      calendarView: z.enum(['month', 'week', 'day', 'agenda']).default('month'),
      weekStart: z.union([z.literal(0), z.literal(1)]).default(APP_DEFAULTS.calendar.weekStart),
    })
    .default({}),
  tasks: z
    .object({
      defaultPriority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
      defaultStatus: z.enum(['not_started', 'in_progress', 'on_hold']).default('not_started'),
    })
    .default({}),
  habits: z
    .object({
      graceDays: z.number().int().min(0).max(7).default(APP_DEFAULTS.habits.graceDays),
      windowDays: z.number().int().min(7).max(90).default(APP_DEFAULTS.habits.windowDays),
    })
    .default({}),
  dashboard: z
    .object({
      rangeDays: z
        .number()
        .int()
        .refine((n) => (APP_DEFAULTS.dashboard.rangeOptions as readonly number[]).includes(n))
        .default(APP_DEFAULTS.dashboard.rangeDays),
    })
    .default({}),
  focus: z
    .object({
      focusMin: z.number().int().min(1).max(120).default(APP_DEFAULTS.focus.focusMin),
      shortBreakMin: z.number().int().min(1).max(60).default(APP_DEFAULTS.focus.shortBreakMin),
      longBreakMin: z.number().int().min(1).max(90).default(APP_DEFAULTS.focus.longBreakMin),
      longEvery: z.number().int().min(2).max(10).default(APP_DEFAULTS.focus.longEvery),
      breakReminders: z.boolean().default(true),
    })
    .default({}),
  notes: z
    .object({
      maxAttachmentMb: z
        .number()
        .int()
        .min(1)
        .max(L.maxAttachmentMb)
        .default(Math.round(APP_DEFAULTS.notes.maxAttachmentBytes / 1048576)),
      autoLockMinutes: z.number().int().min(1).max(L.maxAutoLockMinutes).default(APP_DEFAULTS.vault.autoLockMinutes),
    })
    .default({}),
})
export type AppSettings = z.infer<typeof appSettingsSchema>

/** Upgrade older stored shapes step by step. Add `MIGRATIONS[n]` when SETTINGS_VERSION moves past n. */
const MIGRATIONS: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {}

export function migrateSettings(raw: unknown): Record<string, unknown> {
  let cur: Record<string, unknown> = typeof raw === 'object' && raw !== null ? { ...(raw as Record<string, unknown>) } : {}
  for (let v = Number(cur.version ?? 1); v < SETTINGS_VERSION; v++) cur = { ...(MIGRATIONS[v]?.(cur) ?? cur), version: v + 1 }
  return cur
}

export function parseSettings(raw: unknown): AppSettings {
  const migrated = migrateSettings(raw),
    out: Record<string, unknown> = {}
  for (const [k, s] of Object.entries(appSettingsSchema.shape)) {
    const r = s.safeParse(migrated[k])
    out[k] = r.success ? r.data : s.parse(undefined) // a bad section falls back alone
  }
  return appSettingsSchema.parse(out)
}
