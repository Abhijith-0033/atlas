import { z } from 'zod'
import { docToPlainText } from './notes/richtext'
import { timeKey, toDateKey } from '@/shared/lib/date'
import { defineEntity, type EntityConfig } from './entity'

const required = (label: string) => z.string().trim().min(1, `${label} is required`)

const REPEATS = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
]

const REMINDER_OFFSETS = [
  { value: 'none', label: 'No reminder' },
  { value: '0', label: 'At due time' },
  { value: '10', label: '10 minutes before' },
  { value: '30', label: '30 minutes before' },
  { value: '60', label: '1 hour before' },
  { value: '1440', label: '1 day before' },
]

export const taskEntity = defineEntity({
  key: 'tasks',
  singular: 'task',
  plural: 'Tasks',
  titleField: 'title',
  subtitleField: 'dueDate',
  toggleField: ['status', 'dueDate', 'dueTime', 'snoozedUntil'],
  /** Records when a task was completed (kept across later edits) so the dashboard can chart real completion history. Clears repeat fields when not repeating. */
  derive: (v, prev, now) => ({
    completedAt:
      v.status === 'completed'
        ? prev?.status === 'completed' && typeof prev.completedAt === 'number'
          ? prev.completedAt
          : now
        : undefined,
    ...(v.repeat === 'none' ? { repeatEvery: undefined, repeatUntil: undefined, repeatAnchor: undefined } : {}),
  }),
  children: [{ key: 'subtasks', foreignKey: 'taskId' }],
  schema: z.object({
    title: required('Title'),
    description: z.string().optional(),
    dueDate: z.string().optional(),
    dueTime: z.string().optional(),
    reminderOffset: z.enum(['none', '0', '10', '30', '60', '1440']).default('none'),
    snoozedUntil: z.string().optional(),
    priority: z.enum(['low', 'normal', 'high', 'urgent']),
    status: z.enum(['not_started', 'in_progress', 'completed', 'on_hold', 'cancelled']),
    repeat: z.enum(['none', 'daily', 'weekly', 'monthly', 'yearly']).default('none'),
    repeatEvery: z.number().int().min(1, 'Must be 1 or more').optional(),
    repeatUntil: z.string().optional(),
    repeatAnchor: z.number().optional(),
    completedAt: z.number().optional(),
  }),
  fields: [
    { name: 'title', label: 'Title', type: 'text' },
    { name: 'description', label: 'Description', type: 'textarea' },
    { name: 'dueDate', label: 'Due date', type: 'date' },
    { name: 'dueTime', label: 'Due time', type: 'time', showWhen: (v) => Boolean(v.dueDate) },
    {
      name: 'reminderOffset',
      label: 'Reminder',
      type: 'select',
      options: REMINDER_OFFSETS,
      showWhen: (v) => Boolean(v.dueDate),
    },
    {
      name: 'priority',
      label: 'Priority',
      type: 'select',
      options: [
        { value: 'low', label: 'Low' },
        { value: 'normal', label: 'Normal' },
        { value: 'high', label: 'High' },
        { value: 'urgent', label: 'Urgent' },
      ],
    },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      options: [
        { value: 'not_started', label: 'Not started' },
        { value: 'in_progress', label: 'In progress' },
        { value: 'completed', label: 'Completed' },
        { value: 'on_hold', label: 'On hold' },
        { value: 'cancelled', label: 'Cancelled' },
      ],
    },
    { name: 'repeat', label: 'Repeat', type: 'select', options: REPEATS },
    {
      name: 'repeatEvery',
      label: 'Repeat every (interval, default 1)',
      type: 'number',
      showWhen: (v) => Boolean(v.repeat && v.repeat !== 'none'),
    },
    {
      name: 'repeatUntil',
      label: 'Stop repeating after',
      type: 'date',
      showWhen: (v) => Boolean(v.repeat && v.repeat !== 'none'),
    },
  ],
})

export const subtaskEntity = defineEntity({
  key: 'subtasks',
  singular: 'subtask',
  plural: 'Subtasks',
  titleField: 'title',
  subtitleField: 'dueDate',
  toggleField: ['done', 'status'],
  derive: (v, prev, now) => {
    const status = typeof v.status === 'string' ? v.status : v.done ? 'completed' : 'not_started'
    const isDone = status === 'completed'
    return {
      done: isDone,
      status,
      completedAt: isDone
        ? prev?.status === 'completed' && typeof prev.completedAt === 'number'
          ? prev.completedAt
          : now
        : undefined,
      ...(v.repeat === 'none' ? { repeatEvery: undefined, repeatUntil: undefined, repeatAnchor: undefined } : {}),
    }
  },
  schema: z.object({
    taskId: z.string().min(1),
    title: required('Title'),
    description: z.string().optional(),
    done: z.boolean().default(false),
    dueDate: z.string().optional(),
    priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
    status: z.enum(['not_started', 'in_progress', 'completed', 'on_hold', 'cancelled']).default('not_started'),
    repeat: z.enum(['none', 'daily', 'weekly', 'monthly', 'yearly']).default('none'),
    repeatEvery: z.number().int().min(1, 'Must be 1 or more').optional(),
    repeatUntil: z.string().optional(),
    repeatAnchor: z.number().optional(),
    completedAt: z.number().optional(),
  }),
  fields: [
    { name: 'title', label: 'Title', type: 'text' },
    { name: 'description', label: 'Description', type: 'textarea' },
    { name: 'dueDate', label: 'Due date', type: 'date' },
    {
      name: 'priority',
      label: 'Priority',
      type: 'select',
      options: [
        { value: 'low', label: 'Low' },
        { value: 'normal', label: 'Normal' },
        { value: 'high', label: 'High' },
        { value: 'urgent', label: 'Urgent' },
      ],
    },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      options: [
        { value: 'not_started', label: 'Not started' },
        { value: 'in_progress', label: 'In progress' },
        { value: 'completed', label: 'Completed' },
        { value: 'on_hold', label: 'On hold' },
        { value: 'cancelled', label: 'Cancelled' },
      ],
    },
    { name: 'repeat', label: 'Repeat', type: 'select', options: REPEATS },
    {
      name: 'repeatEvery',
      label: 'Repeat every (interval, default 1)',
      type: 'number',
      showWhen: (v) => Boolean(v.repeat && v.repeat !== 'none'),
    },
    {
      name: 'repeatUntil',
      label: 'Stop repeating after',
      type: 'date',
      showWhen: (v) => Boolean(v.repeat && v.repeat !== 'none'),
    },
  ],
})

export const noteEntity = defineEntity({
  key: 'notes',
  singular: 'note',
  plural: 'Notes',
  titleField: 'title',
  subtitleField: 'body',
  toggleField: ['pinned', 'favorite', 'archived'],
  searchFields: ['title', 'body'],
  derive: (v) => ({ body: docToPlainText(typeof v.doc === 'string' ? v.doc : undefined) }),
  schema: z.object({
    title: required('Title'),
    body: z.string().optional(),
    doc: z.string().optional(),
    folderId: z.string().optional(),
    pinned: z.boolean().default(false),
    favorite: z.boolean().default(false),
    archived: z.boolean().default(false),
  }),
  fields: [
    { name: 'title', label: 'Title', type: 'text' },
    { name: 'folderId', label: 'Folder', type: 'relation', source: 'folders', labelField: 'name' },
    { name: 'doc', label: 'Note', type: 'richtext', fallbackField: 'body' },
  ],
})

export const folderEntity = defineEntity({
  key: 'folders',
  singular: 'folder',
  plural: 'Folders',
  titleField: 'name',
  schema: z.object({ name: required('Name'), parentId: z.string().optional() }),
  fields: [
    { name: 'name', label: 'Folder name', type: 'text' },
    { name: 'parentId', label: 'Inside folder', type: 'relation', source: 'folders', labelField: 'name' },
  ],
})

export const habitEntity = defineEntity({
  key: 'habits',
  singular: 'habit',
  plural: 'Habits',
  titleField: 'name',
  subtitleField: 'unit',
  derive: (v) => ({
    ...(v.kind === 'yes_no' ? { target: undefined, unit: undefined } : {}),
    ...(v.schedule !== 'times_per_week' ? { weeklyTarget: undefined } : {}),
  }),
  schema: z.object({
    name: required('Name'),
    kind: z.enum(['yes_no', 'numeric', 'duration']),
    schedule: z.enum(['daily', 'weekdays', 'times_per_week']).default('daily'),
    weeklyTarget: z.number().int().min(1).max(7).optional(),
    target: z.number().positive('Target must be above zero').optional(),
    unit: z.string().optional(),
    reminderTime: z.string().optional(),
  }),
  fields: [
    { name: 'name', label: 'Habit name', type: 'text' },
    {
      name: 'kind',
      label: 'Type',
      type: 'select',
      options: [
        { value: 'yes_no', label: 'Yes or no' },
        { value: 'numeric', label: 'Number' },
        { value: 'duration', label: 'Duration' },
      ],
    },
    {
      name: 'schedule',
      label: 'Schedule',
      type: 'select',
      options: [
        { value: 'daily', label: 'Every day' },
        { value: 'weekdays', label: 'Weekdays only (Mon–Fri)' },
        { value: 'times_per_week', label: 'X times per week' },
      ],
    },
    {
      name: 'weeklyTarget',
      label: 'Times per week (1–7)',
      type: 'number',
      showWhen: (v) => v.schedule === 'times_per_week',
    },
    { name: 'target', label: 'Daily target', type: 'number', showWhen: (v) => Boolean(v.kind && v.kind !== 'yes_no') },
    { name: 'unit', label: 'Unit', type: 'text', showWhen: (v) => Boolean(v.kind && v.kind !== 'yes_no') },
    { name: 'reminderTime', label: 'Remind me at', type: 'time' },
  ],
})

export const checkinEntity = defineEntity({
  key: 'checkins',
  singular: 'check-in',
  plural: 'Check-ins',
  titleField: 'date',
  confirm: { edit: false, delete: false }, // ADR 0003: logged with Undo toast instead of a dialog
  schema: z.object({
    habitId: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    value: z.number().min(0),
    note: z.string().optional(),
    skipped: z.boolean().optional(),
    skipReason: z.string().optional(),
  }),
  fields: [],
})

export const notificationEntity = defineEntity({
  key: 'notifications',
  singular: 'notification',
  plural: 'Notifications',
  titleField: 'title',
  subtitleField: 'body',
  toggleField: 'read',
  ops: { create: false, edit: false },
  schema: z.object({
    category: z.enum(['task', 'habit', 'system']),
    kind: z.string(),
    title: z.string().min(1),
    body: z.string().optional(),
    key: z.string().min(1),
    read: z.boolean(),
    targetKey: z.string().optional(),
    targetId: z.string().optional(),
  }),
  fields: [],
})

/** Wrapped keys and key-derivation parameters only. Safe to sync: nothing here can decrypt without the password or recovery key. */
export const vaultEntity = defineEntity({
  key: 'vault',
  singular: 'vault',
  plural: 'Vault',
  titleField: 'label',
  ops: { create: false, edit: false },
  schema: z.object({ label: z.string(), data: z.string().min(1) }),
  fields: [],
})
/** `cipher` is AES-GCM ciphertext of {title, body}. The label is a constant so dialogs never reveal content. */
export const vaultNoteEntity = defineEntity({
  key: 'vaultNotes',
  singular: 'private note',
  plural: 'Private notes',
  titleField: 'label',
  schema: z.object({ label: z.string(), cipher: z.string().min(1) }),
  fields: [],
})

/** Completed or ended-early focus sessions. System-written, so no create or edit screen. */
export const focusSessionEntity = defineEntity({
  key: 'focusSessions',
  singular: 'focus session',
  plural: 'Focus sessions',
  titleField: 'label',
  subtitleField: 'when',
  ops: { create: false, edit: false },
  derive: (v) => {
    const start = new Date(Number(v.startedAt))
    const min = Math.max(1, Math.round(Number(v.actualSec) / 60))
    return {
      label: `${min} min ${v.kind === 'focus' ? 'focus' : 'break'}${v.taskTitle ? ` on ${String(v.taskTitle)}` : ''}${v.completed ? '' : ' (ended early)'}`,
      when: `${toDateKey(start)} ${timeKey(start)}`,
    }
  },
  schema: z.object({
    kind: z.enum(['focus', 'shortBreak', 'longBreak']),
    taskId: z.string().optional(),
    taskTitle: z.string().optional(),
    startedAt: z.number(),
    plannedSec: z.number().int().min(1),
    actualSec: z.number().int().min(0),
    completed: z.boolean(),
    label: z.string().optional(),
    when: z.string().optional(),
  }),
  fields: [],
})

export const goalEntity = defineEntity({
  key: 'goals',
  singular: 'goal',
  plural: 'Goals',
  titleField: 'title',
  subtitleField: 'targetDate',
  toggleField: 'status',
  searchFields: ['title', 'description'],
  children: [{ key: 'milestones', foreignKey: 'goalId' }],
  /** Keeps the achievement date across edits, like task completion. */
  derive: (v, prev, now) => ({
    achievedAt:
      v.status === 'achieved' ? (prev?.status === 'achieved' && typeof prev.achievedAt === 'number' ? prev.achievedAt : now) : undefined,
  }),
  schema: z.object({
    title: required('Title'),
    description: z.string().optional(),
    targetDate: z.string().optional(),
    status: z.enum(['active', 'achieved', 'paused']).default('active'),
    taskIds: z.array(z.string()).default([]),
    habitIds: z.array(z.string()).default([]),
    achievedAt: z.number().optional(),
  }),
  fields: [
    { name: 'title', label: 'Goal', type: 'text' },
    { name: 'description', label: 'Why it matters', type: 'textarea' },
    { name: 'targetDate', label: 'Target date', type: 'date' },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      options: [
        { value: 'active', label: 'Active' },
        { value: 'achieved', label: 'Achieved' },
        { value: 'paused', label: 'Paused' },
      ],
    },
    { name: 'taskIds', label: 'Linked tasks', type: 'multirelation', source: 'tasks', labelField: 'title' },
    { name: 'habitIds', label: 'Linked habits', type: 'multirelation', source: 'habits', labelField: 'name' },
  ],
})

export const milestoneEntity = defineEntity({
  key: 'milestones',
  singular: 'milestone',
  plural: 'Milestones',
  titleField: 'title',
  toggleField: 'done',
  derive: (v, prev, now) => ({
    completedAt: v.done ? (prev?.done && typeof prev.completedAt === 'number' ? prev.completedAt : now) : undefined,
  }),
  schema: z.object({
    goalId: z.string().min(1),
    title: required('Title'),
    done: z.boolean(),
    dueDate: z.string().optional(),
    completedAt: z.number().optional(),
  }),
  fields: [],
})

export const journalEntryEntity = defineEntity({
  key: 'journalEntries',
  singular: 'journal entry',
  plural: 'Journal entries',
  titleField: 'date',
  subtitleField: 'content',
  toggleField: ['content', 'mood'],
  searchFields: ['date', 'content', 'mood'],
  schema: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
    content: z.string().default(''),
    mood: z.string().default(''),
  }),
  fields: [
    { name: 'date', label: 'Date', type: 'date' },
    { name: 'mood', label: 'Mood', type: 'text' },
    { name: 'content', label: 'Entry', type: 'textarea' },
  ],
})

export const journalGoalEntity = defineEntity({
  key: 'journalGoals',
  singular: 'journal goal',
  plural: 'Journal goals',
  titleField: 'title',
  subtitleField: 'month',
  schema: z.object({
    title: required('Title').max(24, 'Keep goal name under 24 characters'),
    month: z.string().regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM'),
    sortOrder: z.number().int().min(0).default(0),
  }),
  fields: [{ name: 'title', label: 'Goal name', type: 'text' }],
})

export const journalGoalLogEntity = defineEntity({
  key: 'journalGoalLogs',
  singular: 'goal check',
  plural: 'Goal checks',
  titleField: 'date',
  toggleField: 'status',
  schema: z.object({
    goalId: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
    status: z.number().int().min(0).max(2),
  }),
  fields: [],
})

/** Every entity by key. Used by backup and restore to validate records against the same schemas the app uses. */
export const ENTITIES: Record<string, EntityConfig> = Object.fromEntries(
  [
    taskEntity,
    subtaskEntity,
    noteEntity,
    folderEntity,
    habitEntity,
    checkinEntity,
    notificationEntity,
    vaultEntity,
    vaultNoteEntity,
    focusSessionEntity,
    goalEntity,
    milestoneEntity,
    journalEntryEntity,
    journalGoalEntity,
    journalGoalLogEntity,
  ].map((e) => [e.key, e]),
)
