import { useMemo, useState, type FormEvent } from 'react'
import { useNav } from '@/app/nav'
import { useEntityMutations } from '@/core/createEntityModule'
import { useRecordSets } from '@/core/queries'
import { useAppSettings } from '@/core/settings/store'
import { checkinEntity, taskEntity } from '@/domain/entities'
import { focusStats } from '@/domain/focus/stats'
import { completedThisWeek, isHabitDueOn, scheduleLabel } from '@/domain/habits/schedule'
import { targetOf } from '@/domain/habits/streaks'
import { formatParsedSummary, parseSmartTask } from '@/domain/tasks/smartAdd'
import { formatDuration, secondsByTask } from '@/domain/tasks/timeSpent'
import { inView } from '@/domain/tasks/views'
import { useFormats } from '@/shared/hooks/useT'
import { addDays, toDateKey } from '@/shared/lib/date'
import { StatusTile } from '@/shared/patterns/StatusTile'
import { TemplatesModal } from '@/shared/patterns/TemplatesModal'
import { Icon } from '@/shared/ui/Icon'
import { Modal } from '@/shared/ui/Modal'
import { useToast } from '@/shared/ui/Toast'

const KEYS = ['tasks', 'habits', 'checkins', 'notifications', 'focusSessions'] as const

/** One morning command center: smart quick add, tasks due/overdue with snooze & time spent, flexible habits, reminders, focus minutes, and evening review. */
export function TodayPage() {
  const data = useRecordSets(KEYS)
  const nav = useNav()
  const fmt = useFormats()
  const toast = useToast()
  const [settings] = useAppSettings()
  const taskMut = useEntityMutations(taskEntity)
  const checkinMut = useEntityMutations(checkinEntity)

  const [quickText, setQuickText] = useState('')
  const [reviewOpen, setReviewOpen] = useState(false)
  const [tplOpen, setTplOpen] = useState(false)
  const [skipHabit, setSkipHabit] = useState<{ id: string; name: string } | null>(null)
  const [skipReason, setSkipReason] = useState('')

  const today = toDateKey()
  const tomorrow = addDays(today, 1)
  const parsed = useMemo(() => (quickText.trim() ? parseSmartTask(quickText, today) : null), [quickText, today])
  const parsedSummary = parsed ? formatParsedSummary(parsed) : ''

  if (!data) return null

  const timeMap = secondsByTask(data.focusSessions)
  const fStats = focusStats(data.focusSessions, today, 7)

  const dueToday = data.tasks.filter((t) => inView('today', t, today))
  const overdue = data.tasks.filter((t) => inView('overdue', t, today))
  const dayTasks = [...overdue, ...dueToday]
  const doneTodayCount = data.tasks.filter(
    (t) => t.status === 'completed' && typeof t.completedAt === 'number' && toDateKey(new Date(t.completedAt)) === today,
  ).length

  const habitsToday = data.habits.filter((h) => isHabitDueOn(h, today))
  const habitsLeft = habitsToday.filter((h) => {
    const target = targetOf(h)
    const logged = data.checkins.filter((c) => c.habitId === h.id && c.date === today && !c.skipped).reduce((s, c) => s + Number(c.value ?? 0), 0)
    const skipped = data.checkins.some((c) => c.habitId === h.id && c.date === today && Boolean(c.skipped))
    return logged < target && !skipped
  }).length

  const unreadAlerts = data.notifications.filter((n) => !n.read)

  const addSmartTask = async (e: FormEvent) => {
    e.preventDefault()
    if (!parsed || !parsed.title.trim()) return
    await taskMut.createRecord({
      title: parsed.title,
      dueDate: parsed.dueDate ?? today,
      dueTime: parsed.dueTime,
      priority: parsed.priority ?? settings.tasks.defaultPriority,
      status: settings.tasks.defaultStatus,
      repeat: parsed.repeat ?? 'none',
      repeatEvery: parsed.repeatEvery,
      reminderOffset: parsed.dueTime ? '30' : 'none',
    })
    setQuickText('')
    toast.push(parsedSummary ? `Added (${parsedSummary})` : 'Added to today')
  }

  const snoozeTask = async (t: (typeof data.tasks)[number]) => {
    await taskMut.quickSet(t, tomorrow, 'dueDate')
    toast.push(`Snoozed "${String(t.title)}" to tomorrow`)
  }

  const moveAllToTomorrow = async () => {
    for (const t of dayTasks) {
      await taskMut.quickSet(t, tomorrow, 'dueDate')
    }
    setReviewOpen(false)
    toast.push(`Moved ${dayTasks.length} unfinished ${dayTasks.length === 1 ? 'task' : 'tasks'} to tomorrow`)
  }

  const submitSkip = async (e: FormEvent) => {
    e.preventDefault()
    if (!skipHabit) return
    await checkinMut.createRecord({
      habitId: skipHabit.id,
      date: today,
      value: 0,
      skipped: true,
      skipReason: skipReason.trim() || 'Rest day',
    })
    toast.push(`Skipped ${skipHabit.name}`)
    setSkipHabit(null)
    setSkipReason('')
  }

  return (
    <section>
      <header className="page-top">
        <div>
          <div className="date-eyebrow">
            <span>{fmt.day(today, { weekday: 'long', month: 'short', day: 'numeric' })}</span>
          </div>
          <h1 style={{ margin: 0 }}>Today</h1>
        </div>
        <div className="page-top-actions">
          <button
            type="button"
            className="btn sm icon-only"
            aria-label="Templates and lists"
            title="Templates & Lists"
            onClick={() => setTplOpen(true)}
          >
            <Icon name="checklist" size={16} />
          </button>
          <button
            type="button"
            className="btn sm primary"
            onClick={() => setReviewOpen(true)}
          >
            Evening review
          </button>
        </div>
      </header>

      {/* Smart Quick Add */}
      <form className="smart-add" onSubmit={(e) => void addSmartTask(e)}>
        <input
          className="search"
          aria-label="Smart quick add task"
          placeholder='Try: "call bank tomorrow 5pm" or "pay rent every month"'
          value={quickText}
          onChange={(e) => setQuickText(e.target.value)}
        />
        <button type="submit" className="btn create icon-only" disabled={!quickText.trim()} aria-label="Add task" title="Add task">
          <Icon name="plus" size={18} strokeWidth={2.5} />
        </button>
      </form>
      {parsedSummary && (
        <p className="smart-preview" role="status">
          Will save: <strong>{parsed?.title}</strong> · {parsedSummary}
        </p>
      )}

      {/* Morning summary tiles */}
      <div className="tile-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginTop: 14 }}>
        <StatusTile tone="mauve" label="Due today" count={dayTasks.length} icon="tasks" onClick={() => nav.go('tasks')} />
        <StatusTile tone="sage" label="Habits left" count={habitsLeft} icon="habits" onClick={() => nav.go('habits')} />
        <StatusTile tone="peach" label="Focus min" count={fStats.todayMin} icon="focus" onClick={() => nav.go('focus')} />
      </div>

      {/* Tasks due today & overdue */}
      <div className="section-bar">
        <h2>Tasks for today</h2>
        <span className="note" style={{ fontSize: 12 }}>
          {doneTodayCount} done today
        </span>
      </div>
      {dayTasks.length === 0 ? (
        <p className="empty">You're all clear for today.</p>
      ) : (
        <div className="task-stack">
          {dayTasks.map((t) => {
            const due = typeof t.dueDate === 'string' ? t.dueDate : null
            const dueTime = typeof t.dueTime === 'string' && t.dueTime ? t.dueTime : null
            const isOverdue = Boolean(due && due < today)
            const spent = formatDuration(timeMap.get(t.id) ?? 0)
            return (
              <article className="task-card" key={t.id}>
                <input
                  type="checkbox"
                  aria-label={`Mark ${String(t.title)} complete`}
                  checked={false}
                  onChange={() => void taskMut.quickSet(t, 'completed')}
                />
                <div className="task-card-body">
                  <strong className="task-card-title">{String(t.title)}</strong>
                  <div className="meta">
                    {due && <span className={isOverdue ? 'due overdue' : undefined}>{isOverdue ? `Overdue · ${fmt.date(due)}` : fmt.date(due)}</span>}
                    {dueTime && <span>{dueTime}</span>}
                    {typeof t.reminderOffset === 'string' && t.reminderOffset !== 'none' && (
                      <span className="chip p-high">
                        <Icon name="notifications" size={11} /> {t.reminderOffset === '0' ? 'At time' : `${t.reminderOffset}m before`}
                      </span>
                    )}
                    {spent && <span className="chip p-normal">{spent}</span>}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn sm edit icon-only"
                  aria-label={`Snooze ${String(t.title)} to tomorrow`}
                  title="Snooze to tomorrow"
                  onClick={() => void snoozeTask(t)}
                >
                  <Icon name="clock" size={14} />
                </button>
              </article>
            )
          })}
        </div>
      )}

      {/* Habits today */}
      <div className="section-bar">
        <h2>Habits today</h2>
      </div>
      {habitsToday.length === 0 ? (
        <p className="empty">No habits scheduled today.</p>
      ) : (
        <div className="task-stack">
          {habitsToday.map((h) => {
            const target = targetOf(h)
            const mineToday = data.checkins.filter((c) => c.habitId === h.id && c.date === today)
            const skippedRow = mineToday.find((c) => Boolean(c.skipped))
            const val = mineToday.filter((c) => !c.skipped).reduce((s, c) => s + Number(c.value ?? 0), 0)
            const done = val >= target
            const weekDone = completedThisWeek(data.checkins, h.id, today, target)
            return (
              <article className="task-card" key={h.id}>
                <div className="task-card-body">
                  <strong className={done ? 'task-card-title done' : 'task-card-title'}>{String(h.name)}</strong>
                  <div className="meta">
                    <span className="chip p-normal">{scheduleLabel(h)}</span>
                    {h.schedule === 'times_per_week' && (
                      <span className="chip p-low">
                        {weekDone}/{Number(h.weeklyTarget ?? 3)} this week
                      </span>
                    )}
                    {skippedRow && <span className="chip p-high">Skipped: {String(skippedRow.skipReason ?? 'Rest')}</span>}
                  </div>
                </div>
                {!done && !skippedRow && (
                  <div className="note-icon-group">
                    <button
                      type="button"
                      className="btn sm create icon-only"
                      aria-label={`Check in ${String(h.name)}`}
                      title="Check in"
                      onClick={() => void checkinMut.createRecord({ habitId: h.id, date: today, value: target })}
                    >
                      <Icon name="check" size={15} strokeWidth={2.5} />
                    </button>
                    <button
                      type="button"
                      className="btn sm icon-only"
                      aria-label={`Skip ${String(h.name)} today`}
                      title="Skip with reason"
                      onClick={() => {
                        setSkipReason('')
                        setSkipHabit({ id: h.id, name: String(h.name) })
                      }}
                    >
                      <Icon name="x" size={14} />
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {/* Reminders */}
      {unreadAlerts.length > 0 && (
        <>
          <div className="section-bar">
            <h2>Reminders</h2>
            <button type="button" className="link" onClick={() => nav.go('notifications')}>
              Open alerts
            </button>
          </div>
          <div className="task-stack">
            {unreadAlerts.slice(0, 3).map((a) => (
              <article className="task-card" key={a.id}>
                <Icon name="notifications" size={16} />
                <div className="task-card-body">
                  <strong className="task-card-title">{String(a.title)}</strong>
                  {!!a.body && <small className="note">{String(a.body)}</small>}
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {/* Evening Review Modal */}
      <Modal open={reviewOpen} onClose={() => setReviewOpen(false)} labelledBy="ev-review-title">
        <h2 id="ev-review-title">Evening Review</h2>
        <div className="habit-kpi-row" style={{ marginTop: 12 }}>
          <div className="habit-kpi">
            <strong>{doneTodayCount}</strong>
            <span>Tasks done</span>
          </div>
          <div className="habit-kpi">
            <strong>{fStats.todayMin}m</strong>
            <span>Focused</span>
          </div>
          <div className="habit-kpi">
            <strong>{dayTasks.length}</strong>
            <span>Unfinished</span>
          </div>
        </div>
        {dayTasks.length > 0 ? (
          <p className="note">
            You have <strong>{dayTasks.length}</strong> unfinished {dayTasks.length === 1 ? 'task' : 'tasks'}. Move them to tomorrow to keep
            today's list honest.
          </p>
        ) : (
          <p className="collab-status-ok">Everything scheduled for today is complete. Great work!</p>
        )}
        <div className="modal-actions">
          <button type="button" className="btn cancel" onClick={() => setReviewOpen(false)}>
            Close
          </button>
          {dayTasks.length > 0 && (
            <button type="button" className="btn create" onClick={() => void moveAllToTomorrow()}>
              Move {dayTasks.length} to tomorrow
            </button>
          )}
        </div>
      </Modal>

      {/* Skip Habit Modal */}
      <Modal open={skipHabit !== null} onClose={() => setSkipHabit(null)} labelledBy="skip-habit-title">
        <form onSubmit={(e) => void submitSkip(e)}>
          <h2 id="skip-habit-title">Skip {skipHabit?.name} today</h2>
          <div className="field">
            <label htmlFor="skip-reason">Reason (optional)</label>
            <input
              id="skip-reason"
              placeholder="e.g. Traveling, sick, rest day"
              value={skipReason}
              onChange={(e) => setSkipReason(e.target.value)}
              autoFocus
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn cancel" onClick={() => setSkipHabit(null)}>
              Cancel
            </button>
            <button type="submit" className="btn primary">
              Skip day
            </button>
          </div>
        </form>
      </Modal>

      <TemplatesModal open={tplOpen} onClose={() => setTplOpen(false)} />
    </section>
  )
}
