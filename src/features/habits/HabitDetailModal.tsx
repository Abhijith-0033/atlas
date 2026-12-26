import type { Entity } from '@/core/db'
import { APP_DEFAULTS } from '@/core/config/defaults'
import { useAppSettings } from '@/core/settings/store'
import { computeStats, targetOf } from '@/domain/habits/streaks'
import { useFormats } from '@/shared/hooks/useT'
import { addDays, toDateKey } from '@/shared/lib/date'
import { AreaChart } from '@/shared/patterns/AreaChart'
import { ChartCard } from '@/shared/patterns/ChartCard'
import { ProgressRing } from '@/shared/patterns/ProgressRing'
import { Icon } from '@/shared/ui/Icon'
import { Modal } from '@/shared/ui/Modal'

interface Props {
  habit: Entity | null
  checkins: Entity[]
  onClose: () => void
  onEdit: (h: Entity) => void
  onShare: (h: Entity) => void
  onDelete: (h: Entity) => void
  onToggleToday: (h: Entity, complete: boolean) => Promise<void>
}

/** Full Habit Detail View: consistency ProgressRing, streak stats, 12-week heatmap calendar, and 14-day AreaChart. */
export function HabitDetailModal({ habit, checkins, onClose, onEdit, onShare, onDelete, onToggleToday }: Props) {
  const [settings] = useAppSettings()
  const fmt = useFormats()
  if (!habit) return null

  const today = toDateKey()
  const cfg = { ...APP_DEFAULTS.habits, graceDays: settings.habits.graceDays, windowDays: settings.habits.windowDays }
  const mine = checkins.filter((c) => c.habitId === habit.id).map((c) => ({ date: String(c.date), value: Number(c.value) }))
  const target = targetOf(habit)
  const stats = computeStats(mine, target, today, toDateKey(new Date(habit.createdAt)), cfg)
  const byDay = new Map<string, number>()
  for (const c of mine) byDay.set(c.date, (byDay.get(c.date) ?? 0) + c.value)
  const todayVal = byDay.get(today) ?? 0
  const isComplete = todayVal >= target

  // 84-day (12-week) heatmap calendar grid
  const heatmapDays = Array.from({ length: 84 }, (_, i) => {
    const date = addDays(today, i - 83)
    const val = byDay.get(date) ?? 0
    const ratio = target > 0 ? val / target : 0
    const level = val <= 0 ? 0 : ratio >= 1 ? 3 : ratio >= 0.5 ? 2 : 1
    return { date, val, level }
  })

  // 14-day progress trend for shared AreaChart
  const chartData = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(today, i - 13)
    return { label: date.slice(5), value: byDay.get(date) ?? 0 }
  })

  return (
    <Modal open={habit !== null} onClose={onClose} labelledBy="habit-detail-title">
      <div className="habit-detail-head">
        <div>
          <h2 id="habit-detail-title" style={{ margin: 0 }}>
            {String(habit.name ?? habit.title ?? 'Habit')}
          </h2>
          <div className="meta" style={{ marginTop: 6 }}>
            <span className="chip p-normal">{habit.kind === 'yes_no' ? 'Yes / No' : `${target} ${String(habit.unit ?? '')}`.trim()}</span>
            {typeof habit.reminderTime === 'string' && habit.reminderTime && (
              <span className="chip p-high">
                <Icon name="clock" size={11} /> {habit.reminderTime}
              </span>
            )}
          </div>
        </div>
        <ProgressRing percent={stats.windowPct} size={66} stroke={6} tone="sage" />
      </div>

      <div className="habit-kpi-row">
        <div className="habit-kpi">
          <strong>{stats.current}</strong>
          <span>Current streak</span>
        </div>
        <div className="habit-kpi">
          <strong>{stats.longest}</strong>
          <span>Best streak</span>
        </div>
        <div className="habit-kpi">
          <strong>{stats.completedDays}</strong>
          <span>Days done</span>
        </div>
      </div>

      <div className="habit-section">
        <div className="habit-section-head">
          <h3>Last 12 weeks</h3>
          <small className="note">
            Today: {todayVal} / {target}
          </small>
        </div>
        <div className="heatmap-grid" role="img" aria-label={`12-week heatmap for ${String(habit.name)}`}>
          {heatmapDays.map((d) => (
            <span
              key={d.date}
              className={`hm-cell hm-${d.level}`}
              data-today={d.date === today}
              title={`${fmt.date(d.date)}: ${d.val} / ${target}`}
            />
          ))}
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        <ChartCard
          title="14-day progress"
          definition="Daily logged total over the last 14 days."
          data={chartData}
        >
          <AreaChart data={chartData} label={`14-day progress for ${String(habit.name)}`} stroke="sage" height={132} />
        </ChartCard>
      </div>

      <div className="modal-actions" style={{ justifyContent: 'space-between' }}>
        <div className="note-icon-group">
          {habit.kind === 'yes_no' && (
            <button
              type="button"
              className={isComplete ? 'btn sm cancel icon-only' : 'btn sm create icon-only'}
              aria-label={isComplete ? 'Undo today' : 'Mark done today'}
              title={isComplete ? 'Undo today' : 'Mark done today'}
              onClick={() => void onToggleToday(habit, isComplete)}
            >
              <Icon name={isComplete ? 'undo' : 'check'} size={15} strokeWidth={2.4} />
            </button>
          )}
          <button
            type="button"
            className="btn sm icon-only"
            aria-label="Collaborators"
            title="Collaborators"
            onClick={() => onShare(habit)}
          >
            <Icon name="users" size={15} />
          </button>
          <button
            type="button"
            className="btn sm edit icon-only"
            aria-label="Edit habit"
            title="Edit"
            onClick={() => {
              onClose()
              onEdit(habit)
            }}
          >
            <Icon name="edit" size={15} />
          </button>
          <button
            type="button"
            className="btn sm cancel icon-only"
            aria-label="Delete habit"
            title="Delete"
            onClick={() => {
              onClose()
              onDelete(habit)
            }}
          >
            <Icon name="trash" size={15} />
          </button>
        </div>
        <button type="button" className="btn cancel" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  )
}
