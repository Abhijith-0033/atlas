import { LANGUAGES } from '@/domain/i18n/catalogs'
import { APP_DEFAULTS } from '@/core/config/defaults'

export interface SettingItem {
  path: string
  label: string
  type: 'select' | 'number' | 'toggle'
  hint?: string
  options?: { value: string; label: string }[]
  numeric?: boolean
  min?: number
  max?: number
}
export interface SettingSection {
  title: string
  items: SettingItem[]
}

/** The settings screen is rendered from this list. Add a preference here and in the schema; no new UI code. */
export const SETTING_SECTIONS: SettingSection[] = [
  {
    title: 'General',
    items: [
      {
        path: 'general.theme',
        label: 'Theme',
        type: 'select',
        options: [
          { value: 'system', label: 'Match my device' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ],
      },
      {
        path: 'general.language',
        label: 'Language',
        type: 'select',
        hint: 'Translates navigation and common buttons. Other text stays in English for now.',
        options: LANGUAGES.map((l) => ({ value: l.code, label: l.name })),
      },
      {
        path: 'general.dateFormat',
        label: 'Date format',
        type: 'select',
        options: [
          { value: 'system', label: 'Match my language (Dec 9, 2026)' },
          { value: 'iso', label: '2026-12-09' },
          { value: 'dmy', label: '09/12/2026 (day first)' },
          { value: 'mdy', label: '12/09/2026 (month first)' },
        ],
      },
      {
        path: 'general.timeFormat',
        label: 'Time format',
        type: 'select',
        options: [
          { value: 'system', label: 'Match my language' },
          { value: '12h', label: '12-hour (2:30 PM)' },
          { value: '24h', label: '24-hour (14:30)' },
        ],
      },
      {
        path: 'general.calendarView',
        label: 'Calendar opens in',
        type: 'select',
        options: [
          { value: 'month', label: 'Month' },
          { value: 'week', label: 'Week' },
          { value: 'day', label: 'Day' },
          { value: 'agenda', label: 'Agenda' },
        ],
      },
      {
        path: 'general.weekStart',
        label: 'Week starts on',
        type: 'select',
        numeric: true,
        options: [
          { value: '1', label: 'Monday' },
          { value: '0', label: 'Sunday' },
        ],
      },
    ],
  },
  {
    title: 'Tasks',
    items: [
      {
        path: 'tasks.defaultPriority',
        label: 'Default priority for new tasks',
        type: 'select',
        options: [
          { value: 'low', label: 'Low' },
          { value: 'normal', label: 'Normal' },
          { value: 'high', label: 'High' },
          { value: 'urgent', label: 'Urgent' },
        ],
      },
      {
        path: 'tasks.defaultStatus',
        label: 'Default status for new tasks',
        type: 'select',
        options: [
          { value: 'not_started', label: 'Not started' },
          { value: 'in_progress', label: 'In progress' },
          { value: 'on_hold', label: 'On hold' },
        ],
      },
    ],
  },
  {
    title: 'Habits',
    items: [
      {
        path: 'habits.graceDays',
        label: 'Grace days in a streak',
        type: 'number',
        min: 0,
        max: 7,
        hint: 'Missed days allowed before a streak breaks. Your history is never changed.',
      },
      { path: 'habits.windowDays', label: 'Consistency window (days)', type: 'number', min: 7, max: 90 },
    ],
  },
  {
    title: 'Dashboard',
    items: [
      {
        path: 'dashboard.rangeDays',
        label: 'Default chart range',
        type: 'select',
        numeric: true,
        options: APP_DEFAULTS.dashboard.rangeOptions.map((n) => ({ value: String(n), label: `Last ${n} days` })),
      },
    ],
  },
  {
    title: 'Focus',
    items: [
      { path: 'focus.focusMin', label: 'Focus session (minutes)', type: 'number', min: 1, max: 120 },
      { path: 'focus.shortBreakMin', label: 'Short break (minutes)', type: 'number', min: 1, max: 60 },
      { path: 'focus.longBreakMin', label: 'Long break (minutes)', type: 'number', min: 1, max: 90 },
      { path: 'focus.longEvery', label: 'Long break after every (sessions)', type: 'number', min: 2, max: 10 },
      { path: 'focus.breakReminders', label: 'Remind me to take a break when a session ends', type: 'toggle' },
    ],
  },
  {
    title: 'Notes and privacy',
    items: [
      { path: 'notes.maxAttachmentMb', label: 'Largest image (MB)', type: 'number', min: 1, max: APP_DEFAULTS.limits.maxAttachmentMb },
      {
        path: 'notes.autoLockMinutes',
        label: 'Lock private notes after (minutes idle)',
        type: 'number',
        min: 1,
        max: APP_DEFAULTS.limits.maxAutoLockMinutes,
      },
    ],
  },
]

export const getPath = (o: unknown, path: string): unknown =>
  path.split('.').reduce<unknown>((a, k) => (a as Record<string, unknown> | undefined)?.[k], o)
export function setPath<T extends object>(o: T, path: string, value: unknown): T {
  const [head, ...rest] = path.split('.')
  const cur = o as Record<string, unknown>
  return { ...o, [head!]: rest.length ? setPath((cur[head!] ?? {}) as object, rest.join('.'), value) : value } as T
}
