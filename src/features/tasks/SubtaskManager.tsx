import { useRef, useState } from 'react'
import { useEntityMutations } from '@/core/createEntityModule'
import type { Entity } from '@/core/db'
import { subtaskEntity } from '@/domain/entities'
import { anchorDayOf, nextDue, type Repeat } from '@/domain/tasks/recurrence'
import { useFormats } from '@/shared/hooks/useT'
import { toDateKey } from '@/shared/lib/date'
import { EntityForm } from '@/shared/patterns/EntityForm'
import { useConfirm } from '@/shared/ui/ConfirmDialog'
import { Icon } from '@/shared/ui/Icon'
import { Modal } from '@/shared/ui/Modal'
import { useToast } from '@/shared/ui/Toast'

interface Props {
  parent: Entity | null
  subtasks: Entity[]
  onClose: () => void
  /** Called whenever a subtask toggle should complete or reopen the parent task. */
  onParentStatusChange: (parent: Entity, nextStatus: 'completed' | 'in_progress') => Promise<void>
}

/** Enterprise Subtask Manager modal: view, quick-add, create/edit full subtasks (due date, priority, status, repeat), and auto-complete the parent task when all subtasks finish. */
export function SubtaskManager({ parent, subtasks, onClose, onParentStatusChange }: Props) {
  const m = useEntityMutations(subtaskEntity)
  const confirm = useConfirm()
  const toast = useToast()
  const fmt = useFormats()
  const today = toDateKey()

  const [editing, setEditing] = useState<Entity | 'new' | null>(null)
  const dirtyRef = useRef(false)

  if (!parent) return null

  const activeSubs = subtasks.filter((s) => s.status !== 'cancelled')
  const doneCount = activeSubs.filter((s) => Boolean(s.done) || s.status === 'completed').length
  const totalCount = activeSubs.length
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0

  const syncParentFromSubtasks = async (updatedList: { id: string; done: boolean; status: string }[]) => {
    const active = updatedList.filter((s) => s.status !== 'cancelled')
    if (active.length === 0) return
    const allDone = active.every((s) => s.done || s.status === 'completed')
    if (allDone && parent.status !== 'completed') {
      await onParentStatusChange(parent, 'completed')
      toast.push('All subtasks done — main task completed')
    } else if (!allDone && parent.status === 'completed') {
      await onParentStatusChange(parent, 'in_progress')
      toast.push('Subtask reopened — main task moved to In progress')
    }
  }

  const toggleSubtask = async (s: Entity, checked: boolean) => {
    const nextStatus = checked ? 'completed' : 'not_started'
    await m.quickSet(s, nextStatus, 'status')
    if (checked) {
      const base = typeof s.dueDate === 'string' && s.dueDate ? s.dueDate : today
      const anchor = Number(s.repeatAnchor) || anchorDayOf(base)
      const next = nextDue(
        {
          repeat: (s.repeat as Repeat) ?? 'none',
          every: Number(s.repeatEvery) || 1,
          until: s.repeatUntil ? String(s.repeatUntil) : undefined,
        },
        base,
        anchor,
      )
      if (next) {
        await m.createRecord({
          taskId: parent.id,
          title: s.title,
          description: s.description,
          dueDate: next,
          priority: s.priority ?? 'normal',
          status: 'not_started',
          done: false,
          repeat: s.repeat,
          repeatEvery: s.repeatEvery,
          repeatUntil: s.repeatUntil,
          repeatAnchor: anchor,
        })
        toast.push(`Subtask done. Next one is due ${fmt.date(next)}`)
      }
    }
    const nextList = subtasks.map((item) =>
      item.id === s.id ? { id: item.id, done: checked, status: nextStatus } : { id: item.id, done: Boolean(item.done), status: String(item.status ?? (item.done ? 'completed' : 'not_started')) },
    )
    await syncParentFromSubtasks(nextList)
  }

  const closeEditor = async () => {
    if (editing && dirtyRef.current && !(await confirm({ intent: 'discardChanges', entity: 'subtask' }))) return
    dirtyRef.current = false
    setEditing(null)
  }

  return (
    <>
      <Modal open={parent !== null && editing === null} onClose={onClose} labelledBy="submgr-title">
        <div className="submgr-head">
          <div>
            <h2 id="submgr-title" style={{ margin: 0 }}>
              {String(parent.title)}
            </h2>
            <p className="note" style={{ margin: '2px 0 0' }}>
              Subtasks automatically complete the main task when all are done.
            </p>
          </div>
          <button type="button" className="btn create sm" onClick={() => setEditing('new')}>
            <Icon name="plus" size={14} strokeWidth={2.5} />
            Add subtask
          </button>
        </div>

        {totalCount > 0 && (
          <div className="submgr-progress">
            <div className={`mini-progress ${pct === 100 ? 'sage' : 'peach'}`} style={{ maxWidth: '100%', height: 7 }}>
              <span style={{ width: `${pct}%` }} />
            </div>
            <small>
              {doneCount} of {totalCount} done ({pct}%)
            </small>
          </div>
        )}

        {subtasks.length === 0 ? (
          <p className="empty small" style={{ padding: '24px 0' }}>
            No subtasks yet. Add one with due date, priority, and repeat options.
          </p>
        ) : (
          <div className="submgr-list">
            {subtasks.map((s) => {
              const isDone = Boolean(s.done) || s.status === 'completed'
              const due = typeof s.dueDate === 'string' && s.dueDate ? s.dueDate : null
              const isOverdue = Boolean(due && due < today && !isDone && s.status !== 'cancelled')
              const repeating = Boolean(s.repeat && s.repeat !== 'none')
              const prio = typeof s.priority === 'string' ? s.priority : 'normal'
              return (
                <div className="submgr-row" key={s.id}>
                  <input
                    type="checkbox"
                    aria-label={`Mark subtask ${String(s.title)} complete`}
                    checked={isDone}
                    onChange={(e) => void toggleSubtask(s, e.target.checked)}
                  />
                  <div className="submgr-body">
                    <span className={isDone ? 'task-card-title done' : 'task-card-title'}>{String(s.title)}</span>
                    <div className="meta" style={{ marginTop: 2 }}>
                      <span className={`chip p-${prio}`}>{prio}</span>
                      {due && (
                        <span className={isOverdue ? 'due overdue' : undefined}>
                          {fmt.date(due)}
                        </span>
                      )}
                      {repeating && (
                        <span title={`Repeats ${String(s.repeat)}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <Icon name="repeat" size={12} />
                          {String(s.repeat)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="ecard-actions">
                    <button
                      type="button"
                      className="btn sm edit icon-only"
                      aria-label={`Edit subtask ${String(s.title)}`}
                      title="Edit subtask"
                      onClick={() => setEditing(s)}
                    >
                      <Icon name="edit" size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn sm cancel icon-only"
                      aria-label={`Delete subtask ${String(s.title)}`}
                      title="Delete subtask"
                      onClick={() => void m.remove(s)}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="btn cancel" onClick={onClose}>
            Close
          </button>
        </div>
      </Modal>

      <Modal open={editing !== null} onClose={() => void closeEditor()} labelledBy="sheet-title">
        {editing && (
          <EntityForm
            cfg={subtaskEntity}
            defaults={
              editing === 'new'
                ? {
                    taskId: parent.id,
                    priority: parent.priority ?? 'normal',
                    status: 'not_started',
                    done: false,
                    repeat: 'none',
                  }
                : undefined
            }
            initial={editing === 'new' ? undefined : editing}
            onCancel={() => void closeEditor()}
            onDirtyChange={(d) => {
              dirtyRef.current = d
            }}
            onSubmit={async (v) => {
              const nextStatus = typeof v.status === 'string' ? v.status : v.done ? 'completed' : 'not_started'
              const nextDone = nextStatus === 'completed'
              const payload = { ...v, taskId: parent.id, status: nextStatus, done: nextDone }
              const ok = editing === 'new' ? await m.create(payload) : await m.update(editing, payload)
              if (ok) {
                dirtyRef.current = false
                setEditing(null)
                if (editing !== 'new') {
                  const nextList = subtasks.map((item) =>
                    item.id === editing.id
                      ? { id: item.id, done: nextDone, status: nextStatus }
                      : { id: item.id, done: Boolean(item.done), status: String(item.status ?? (item.done ? 'completed' : 'not_started')) },
                  )
                  await syncParentFromSubtasks(nextList)
                }
              }
              return ok
            }}
          />
        )}
      </Modal>
    </>
  )
}
