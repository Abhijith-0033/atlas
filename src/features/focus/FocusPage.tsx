import { useEffect, useRef, useState } from 'react'
import { useFormats } from '@/shared/hooks/useT'
import { notify } from '@/core/adapters/browserNotify'
import { usePersistedTimer } from '@/core/focusStore'
import { useEntityMutations } from '@/core/createEntityModule'
import { useRecords } from '@/core/queries'
import { useAppSettings } from '@/core/settings/store'
import { readSettings } from '@/core/settings/notifications'
import { focusSessionEntity, notificationEntity } from '@/domain/entities'
import {
  elapsedMs,
  formatClock,
  isFinished,
  nextBreak,
  pause,
  remainingSec,
  resume,
  start,
  IDLE,
  type Kind,
  type TimerState,
} from '@/domain/focus/timer'
import { focusStats } from '@/domain/focus/stats'
import { inView } from '@/domain/tasks/views'
import { toDateKey } from '@/shared/lib/date'
import { BarChart } from '@/shared/patterns/BarChart'
import { ChartCard } from '@/shared/patterns/ChartCard'
import { EntityPage, type EntityView } from '@/shared/patterns/EntityPage'
import { useToast } from '@/shared/ui/Toast'
import { AppSelect } from '@/shared/ui/AppSelect'

const KIND_LABEL: Record<Kind, string> = { focus: 'Focus', shortBreak: 'Short break', longBreak: 'Long break' }

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    setNow(Date.now())
    if (!active) return
    const id = setInterval(() => setNow(Date.now()), 250)
    const onVisible = () => setNow(Date.now())
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [active])
  return now
}

/** Keeps the screen awake while a session runs, where the browser allows it. */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    void navigator.wakeLock
      .request('screen')
      .then((l) => {
        lock = l
      })
      .catch(() => {})
    return () => {
      void lock?.release()
    }
  }, [on])
}

export function FocusPage() {
  const [timer, setTimer, loaded] = usePersistedTimer()
  const running = timer.phase === 'running'
  const now = useNow(running)
  const [settings] = useAppSettings()
  const fmt = useFormats()
  const cfg = settings.focus
  const sessions = useRecords('focusSessions')
  const openTasks = useRecords('tasks').filter((t) => inView('open', t, toDateKey()))
  const log = useEntityMutations(focusSessionEntity)
  const alerts = useEntityMutations(notificationEntity)
  const toast = useToast()
  const [taskId, setTaskId] = useState('')
  const [full, setFull] = useState(false)
  const [announce, setAnnounce] = useState('')
  const finishing = useRef(false)
  useWakeLock(running)

  const today = toDateKey()
  const stats = focusStats(sessions, today, 7)
  const doneToday = sessions.filter((s) => s.kind === 'focus' && s.completed && toDateKey(new Date(Number(s.startedAt))) === today).length
  const plannedFor = (k: Kind) => 60 * (k === 'focus' ? cfg.focusMin : k === 'shortBreak' ? cfg.shortBreakMin : cfg.longBreakMin)
  const task = openTasks.find((t) => t.id === taskId)

  const finish = async (s: TimerState) => {
    if (finishing.current) return
    finishing.current = true
    try {
      if (s.kind === 'focus' && s.startedAt) {
        await log.createRecord({
          kind: 'focus',
          taskId: s.taskId,
          taskTitle: s.taskTitle,
          startedAt: s.startedAt,
          plannedSec: s.plannedSec,
          actualSec: s.plannedSec,
          completed: true,
        })
        if (cfg.breakReminders) {
          const next = nextBreak(doneToday + 1, cfg.longEvery)
          const body = `Take a ${next === 'longBreak' ? cfg.longBreakMin : cfg.shortBreakMin} minute break.`
          await alerts.createRecord({
            category: 'system',
            kind: 'focus_done',
            title: 'Focus session complete',
            body,
            key: `focus:${s.startedAt}`,
            read: false,
            targetKey: 'focus',
          })
          if ((await readSettings()).browser) await notify('Focus session complete', body, `focus:${s.startedAt}`)
        }
        setAnnounce('Focus session complete. Time for a break.')
        toast.push('Focus session complete')
      } else setAnnounce('Break over.')
      await setTimer({ ...IDLE, kind: s.kind === 'focus' ? nextBreak(doneToday + 1, cfg.longEvery) : 'focus' })
    } finally {
      finishing.current = false
    }
  }
  useEffect(() => {
    if (loaded && timer.phase === 'running' && isFinished(timer, now)) void finish(timer)
  })

  const begin = (kind: Kind) => {
    setAnnounce('')
    return setTimer(
      start(kind, plannedFor(kind), Date.now(), kind === 'focus' && task ? { taskId: task.id, taskTitle: String(task.title) } : undefined),
    )
  }
  const stop = async () => {
    const seconds = Math.floor(elapsedMs(timer, Date.now()) / 1000)
    if (timer.kind === 'focus' && timer.startedAt && seconds >= 60) {
      // short accidental starts are not worth a history entry
      await log.createRecord({
        kind: 'focus',
        taskId: timer.taskId,
        taskTitle: timer.taskTitle,
        startedAt: timer.startedAt,
        plannedSec: timer.plannedSec,
        actualSec: seconds,
        completed: false,
      })
      toast.push('Session saved as ended early')
    }
    await setTimer(IDLE)
    setFull(false)
  }
  useEffect(() => {
    if (!full) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFull(false)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [full])

  const idle = timer.phase === 'idle'
  const label = KIND_LABEL[timer.kind]
  const seconds = idle ? plannedFor(timer.kind) : remainingSec(timer, now)
  const suggested = idle ? timer.kind : 'focus'
  const views: EntityView[] = [
    { id: 'all', label: 'All', test: () => true },
    { id: 'today', label: 'Today', test: (r) => String(r.when).startsWith(today) },
  ]

  return (
    <section>
      <h1>Focus</h1>
      <div className={full ? 'focus-full' : 'timer-card'}>
        <p className="timer-kind">
          {label}
          {timer.taskTitle ? ` · ${timer.taskTitle}` : ''}
          {timer.phase === 'paused' ? ' · paused' : ''}
        </p>
        <div className={full ? undefined : 'timer-ring'}>
          <p className="clock" role="timer" aria-label={`${label}, ${formatClock(seconds)} remaining`}>
            {formatClock(seconds)}
          </p>
        </div>
        <div className="bar" style={{ justifyContent: 'center', margin: 0 }}>
          {idle && (
            <>
              <button className="btn primary" onClick={() => void begin(suggested === 'focus' ? 'focus' : suggested)}>
                Start {suggested === 'focus' ? 'focus' : label.toLowerCase()}
              </button>
              {suggested !== 'focus' && (
                <button className="btn" onClick={() => void begin('focus')}>
                  Skip break, start focus
                </button>
              )}
            </>
          )}
          {running && (
            <button className="btn" onClick={() => void setTimer(pause(timer, Date.now()))}>
              Pause
            </button>
          )}
          {timer.phase === 'paused' && (
            <button className="btn primary" onClick={() => void setTimer(resume(timer, Date.now()))}>
              Resume
            </button>
          )}
          {!idle && (
            <button className="btn" onClick={() => void stop()}>
              {timer.kind === 'focus' ? 'End session' : 'Skip break'}
            </button>
          )}
          <button className="btn" onClick={() => setFull(!full)}>
            {full ? 'Exit full screen' : 'Distraction-free'}
          </button>
        </div>
        <p className="sr-only" role="status">
          {announce}
        </p>
      </div>
      {idle && suggested === 'focus' && !full && (
        <div className="field" style={{ maxWidth: 420, marginTop: 16 }}>
          <label htmlFor="focus-task">What are you working on? (optional)</label>
          <AppSelect
            id="focus-task"
            ariaLabel="Task to focus on"
            value={taskId}
            options={[
              { value: '', label: 'No specific task' },
              ...openTasks.map((t) => ({ value: t.id, label: String(t.title) })),
            ]}
            onChange={setTaskId}
          />
        </div>
      )}
      <p className="note">
        Focused today: {stats.todayMin} min across {stats.todaySessions} {stats.todaySessions === 1 ? 'session' : 'sessions'}. The timer
        keeps correct time if you leave the app, but a reminder at the end only arrives while Atlas is open.
      </p>
      <ChartCard
        title="Focus minutes per day"
        definition="Minutes of completed and ended-early focus sessions, grouped by the day they started. Breaks are not counted."
        data={stats.series}
      >
        <BarChart data={stats.series} label="Focus minutes per day over the last 7 days" />
      </ChartCard>
      <EntityPage cfg={focusSessionEntity} views={views} formatSubtitle={fmt.dateTime} />
    </section>
  )
}
