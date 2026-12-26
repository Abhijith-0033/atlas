import { useState, type DragEvent } from 'react'
import type { Entity } from '@/core/db'
import type { FieldDef } from '@/core/createEntityModule'
import { useFormats } from '@/shared/hooks/useT'
import { toDateKey } from '@/shared/lib/date'
import { formatDuration } from '@/domain/tasks/timeSpent'
import { AppSelect } from '@/shared/ui/AppSelect'
import { Icon } from '@/shared/ui/Icon'

interface Props {
  rows: Entity[]
  subs: Entity[]
  timeMap: Map<string, number>
  statuses: NonNullable<FieldDef['options']>
  today: string
  onStatus: (t: Entity, status: string) => void
  onEdit: (t: Entity) => void
  onDelete: (t: Entity) => void
  onCreate: (status: string) => void
  onSubtasks: (t: Entity) => void
  onShare: (t: Entity) => void
  onSnooze: (t: Entity) => void
}

const HEAD_TONE: Record<string, string> = {
  not_started: 'mauve',
  in_progress: 'peach',
  completed: 'sage',
  on_hold: 'lavender',
  cancelled: 'coral',
}

/** Enterprise Kanban board with colored status header bands, summary counter, inline + Create Task button, drag-and-drop, and structured cards. */
export function TaskBoard({ rows, subs, timeMap, statuses, today, onStatus, onEdit, onDelete, onCreate, onSubtasks, onShare, onSnooze }: Props) {
  const fmt = useFormats()
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [overStatus, setOverStatus] = useState<string | null>(null)

  const handleDragStart = (e: DragEvent, taskId: string) => {
    setDraggingId(taskId)
    e.dataTransfer.setData('text/plain', taskId)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e: DragEvent, status: string) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (overStatus !== status) setOverStatus(status)
  }

  const handleDrop = (e: DragEvent, status: string) => {
    e.preventDefault()
    const id = e.dataTransfer.getData('text/plain') || draggingId
    setOverStatus(null)
    setDraggingId(null)
    if (!id) return
    const task = rows.find((r) => r.id === id)
    if (task && task.status !== status) onStatus(task, status)
  }

  const handleDragEnd = () => {
    setDraggingId(null)
    setOverStatus(null)
  }

  return (
    <div className="kboard">
      {statuses.map((s) => {
        const col = rows.filter((r) => r.status === s.value)
        const tone = HEAD_TONE[s.value] ?? 'mauve'
        const overdueCount = col.filter(
          (t) => typeof t.dueDate === 'string' && t.dueDate && t.dueDate < today && t.status !== 'completed' && t.status !== 'cancelled',
        ).length
        const isDropTarget = overStatus === s.value && draggingId !== null
        return (
          <section
            className="kcol"
            key={s.value}
            aria-label={s.label}
            data-drop={isDropTarget}
            onDragOver={(e) => handleDragOver(e, s.value)}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverStatus(null)
            }}
            onDrop={(e) => handleDrop(e, s.value)}
          >
            <header className={`kcol-band ${tone}`}>
              <h3>
                {s.label} ({col.length})
              </h3>
            </header>

            <div className="kcol-summary">
              <div className="kcol-metric">{col.length}</div>
              <div className="kcol-sub">
                {col.length === 1 ? '1 Task' : `${col.length} Tasks`}
                {overdueCount > 0 && <span className="kcol-overdue"> · {overdueCount} overdue</span>}
              </div>
              <button type="button" className="kcol-add" onClick={() => onCreate(s.value)}>
                <Icon name="plus" size={15} strokeWidth={2.3} />
                Create Task
              </button>
            </div>

            <div className="kcol-cards">
              {col.map((t) => {
                const mine = subs.filter((x) => x.taskId === t.id)
                const doneSubs = mine.filter((x) => x.done).length
                const pct =
                  t.status === 'completed'
                    ? 100
                    : mine.length > 0
                      ? Math.round((doneSubs / mine.length) * 100)
                      : t.status === 'in_progress'
                        ? 55
                        : 15
                const barTone =
                  t.status === 'completed'
                    ? 'sage'
                    : t.status === 'cancelled'
                      ? 'coral'
                      : t.status === 'in_progress'
                        ? 'peach'
                        : 'mauve'
                const due = typeof t.dueDate === 'string' && t.dueDate ? t.dueDate : null
                const isOverdue = Boolean(due && due < today && t.status !== 'completed' && t.status !== 'cancelled')
                const updatedDate = toDateKey(new Date(t.updatedAt))
                const desc = typeof t.description === 'string' && t.description.trim() ? t.description.trim() : null

                return (
                  <article
                    className="ecard"
                    key={t.id}
                    draggable
                    data-dragging={draggingId === t.id}
                    onDragStart={(e) => handleDragStart(e, t.id)}
                    onDragEnd={handleDragEnd}
                  >
                    <div className="ecard-top">
                      <strong className="ecard-title">{String(t.title)}</strong>
                      <span className={`chip p-${String(t.priority)}`}>{String(t.priority)}</span>
                    </div>

                    {desc && <p className="ecard-desc">{desc}</p>}

                    <div className={`mini-progress ${barTone}`} style={{ maxWidth: '100%' }} aria-hidden="true">
                      <span style={{ width: `${pct}%` }} />
                    </div>

                    <div className="ecard-dates">
                      {due ? (
                        <span className={isOverdue ? 'ecard-date overdue' : 'ecard-date'}>
                          <Icon name="calendar" size={13} />
                          {fmt.date(due)}
                          {typeof t.dueTime === 'string' && t.dueTime ? ` · ${t.dueTime}` : ''}
                        </span>
                      ) : (
                        <span className="ecard-date muted">
                          <Icon name="calendar" size={13} />
                          No due date
                        </span>
                      )}
                      {typeof t.reminderOffset === 'string' && t.reminderOffset !== 'none' && (
                        <span className="chip p-high" title="Reminder set">
                          <Icon name="notifications" size={11} /> {t.reminderOffset === '0' ? 'At time' : `${t.reminderOffset}m`}
                        </span>
                      )}
                      {(() => {
                        const spent = formatDuration(timeMap.get(t.id) ?? 0)
                        return spent ? (
                          <span className="chip p-normal" title="Focus time logged">
                            <Icon name="focus" size={11} /> {spent}
                          </span>
                        ) : null
                      })()}
                      <button
                        type="button"
                        className="submgr-pill"
                        onClick={() => onSubtasks(t)}
                        aria-label={`Manage subtasks for ${String(t.title)}`}
                      >
                        <Icon name="tasks" size={12} />
                        {mine.length > 0 ? `${doneSubs}/${mine.length} subtasks` : '+ Subtask'}
                      </button>
                    </div>

                    <div className="ecard-foot">
                      <span className="ecard-updated" title={`Last Updated: ${fmt.dateTime(new Date(t.updatedAt).toISOString())}`}>
                        <Icon name="clock" size={13} />
                        {fmt.date(updatedDate)}
                      </span>
                      <div className="ecard-actions">
                        {t.status !== 'completed' && t.status !== 'cancelled' && (
                          <button
                            type="button"
                            className="btn sm icon-only"
                            aria-label={`Snooze ${String(t.title)} to tomorrow`}
                            title="Snooze to tomorrow"
                            onClick={() => onSnooze(t)}
                          >
                            <Icon name="clock" size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn sm icon-only"
                          aria-label={`Collaborators for ${String(t.title)}`}
                          title="Collaborators & Assignees"
                          onClick={() => onShare(t)}
                        >
                          <Icon name="users" size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn sm edit icon-only"
                          aria-label={`Edit ${String(t.title)}`}
                          title="Edit"
                          onClick={() => onEdit(t)}
                        >
                          <Icon name="edit" size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn sm cancel icon-only"
                          aria-label={`Delete ${String(t.title)}`}
                          title="Delete"
                          onClick={() => onDelete(t)}
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                    </div>

                    <AppSelect
                      variant="pill"
                      ariaLabel={`Move ${String(t.title)} to`}
                      value={String(t.status)}
                      options={statuses.map((o) => ({ value: o.value, label: o.label }))}
                      onChange={(v) => onStatus(t, v)}
                    />
                  </article>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
