export type Kind = 'focus' | 'shortBreak' | 'longBreak'
export interface TimerState {
  phase: 'idle' | 'running' | 'paused'
  kind: Kind
  plannedSec: number
  startedAt: number | null
  /** Time already counted before the current run segment (set on pause). */
  accumulatedMs: number
  resumedAt: number | null
  taskId?: string
  taskTitle?: string
}

export const IDLE: TimerState = { phase: 'idle', kind: 'focus', plannedSec: 0, startedAt: null, accumulatedMs: 0, resumedAt: null }

/** Timestamps, not tick counts: the timer stays correct when the tab is throttled, the phone sleeps, or the app is reopened. */
export const start = (kind: Kind, plannedSec: number, now: number, task?: { taskId?: string; taskTitle?: string }): TimerState => ({
  phase: 'running',
  kind,
  plannedSec,
  startedAt: now,
  accumulatedMs: 0,
  resumedAt: now,
  ...task,
})
export const pause = (s: TimerState, now: number): TimerState =>
  s.phase === 'running'
    ? { ...s, phase: 'paused', accumulatedMs: s.accumulatedMs + Math.max(0, now - (s.resumedAt ?? now)), resumedAt: null }
    : s
export const resume = (s: TimerState, now: number): TimerState => (s.phase === 'paused' ? { ...s, phase: 'running', resumedAt: now } : s)

export const elapsedMs = (s: TimerState, now: number): number =>
  s.accumulatedMs + (s.phase === 'running' && s.resumedAt !== null ? Math.max(0, now - s.resumedAt) : 0)
export const remainingSec = (s: TimerState, now: number): number => Math.max(0, Math.ceil((s.plannedSec * 1000 - elapsedMs(s, now)) / 1000))
export const isFinished = (s: TimerState, now: number): boolean => s.phase !== 'idle' && elapsedMs(s, now) >= s.plannedSec * 1000

/** A long break after every `longEvery` completed focus sessions today, otherwise a short one. */
export const nextBreak = (completedFocusToday: number, longEvery: number): 'shortBreak' | 'longBreak' =>
  completedFocusToday > 0 && completedFocusToday % longEvery === 0 ? 'longBreak' : 'shortBreak'

export const formatClock = (sec: number): string => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
