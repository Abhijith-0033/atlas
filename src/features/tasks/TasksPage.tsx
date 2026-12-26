import { useState } from 'react'
import { useFormats } from '@/shared/hooks/useT'
import { useRecords, getRecord } from '@/core/queries'
import type { Entity } from '@/core/db'
import { useEntityMutations } from '@/core/createEntityModule'
import { useAppSettings } from '@/core/settings/store'
import { addDays, toDateKey } from '@/shared/lib/date'
import { useToast } from '@/shared/ui/Toast'
import { Icon, type IconName } from '@/shared/ui/Icon'
import { EntityPage, type EntityView } from '@/shared/patterns/EntityPage'
import { taskEntity } from '@/domain/entities'
import { secondsByTask } from '@/domain/tasks/timeSpent'
import { TaskBoard } from './TaskBoard'
import { SubtaskManager } from './SubtaskManager'
import { CollaboratorModal } from '@/shared/patterns/CollaboratorModal'
import { SharedWithMe } from '@/shared/patterns/SharedWithMe'
import { TemplatesModal } from '@/shared/patterns/TemplatesModal'
import { anchorDayOf, nextDue, type Repeat } from '@/domain/tasks/recurrence'
import { inView, type TaskView } from '@/domain/tasks/views'

type Layout = 'list' | 'board'
const LAYOUTS: { id: Layout; label: string; icon: IconName }[] = [
  { id: 'board', label: 'Kanban', icon: 'kanban' },
  { id: 'list', label: 'List', icon: 'list' },
]
const STATUSES = taskEntity.fields.find((f) => f.name === 'status')?.options ?? []
const ALL: EntityView = { id: 'all', label: 'All', test: () => true }

export function TasksPage() {
  const m = useEntityMutations(taskEntity)
  const fmt = useFormats()
  const toast = useToast()
  const today = toDateKey()
  const [settings] = useAppSettings()
  const [layout, setLayout] = useState<Layout>('board')
  const [subtaskParentId, setSubtaskParentId] = useState<string | null>(null)
  const [shareTask, setShareTask] = useState<Entity | null>(null)
  const [tplOpen, setTplOpen] = useState(false)
  const tasks = useRecords('tasks')
  const subs = useRecords('subtasks')
  const focusSessions = useRecords('focusSessions')
  const timeMap = secondsByTask(focusSessions)
  const tomorrow = addDays(today, 1)
  const snoozeTask = async (t: Entity) => {
    await m.quickSet(t, tomorrow, 'dueDate')
    toast.push(`Snoozed "${String(t.title)}" to tomorrow`)
  }
  const subtaskParent = subtaskParentId ? (tasks.find((t) => t.id === subtaskParentId) ?? null) : null
  const view = (id: TaskView, label: string): EntityView => ({ id, label, test: (r) => inView(id, r, today) })
  const viewsFor: Record<Layout, EntityView[]> = {
    list: [view('open', 'Open'), view('today', 'Today'), view('overdue', 'Overdue'), view('completed', 'Completed')],
    board: [ALL, view('today', 'Today'), view('overdue', 'Overdue')],
  }

  const setDone = async (t: Entity, done: boolean) => {
    if (!done) {
      await m.quickSet(t, 'not_started')
      return
    }
    await m.quickSet(t, 'completed')
    const base = typeof t.dueDate === 'string' && t.dueDate ? t.dueDate : today
    const anchor = Number(t.repeatAnchor) || anchorDayOf(base)
    const next = nextDue(
      {
        repeat: (t.repeat as Repeat) ?? 'none',
        every: Number(t.repeatEvery) || 1,
        until: t.repeatUntil ? String(t.repeatUntil) : undefined,
      },
      base,
      anchor,
    )
    const spawned = next
      ? await m.createRecord({
          title: t.title,
          description: t.description,
          dueDate: next,
          priority: t.priority,
          status: 'not_started',
          repeat: t.repeat,
          repeatEvery: t.repeatEvery,
          repeatUntil: t.repeatUntil,
          repeatAnchor: anchor,
        })
      : null
    toast.push(next ? `Done. Next one is due ${next}` : 'Task completed', async () => {
      const cur = await getRecord('tasks', t.id)
      if (cur) await m.quickSet(cur, 'not_started')
      const created = spawned && (await getRecord('tasks', spawned.id))
      if (created) await m.discardCreated(created)
    })
  }
  /** Board moves reuse the checkbox path so completing a repeating task always spawns its next occurrence. */
  const changeStatus = (t: Entity, status: string) => (status === 'completed' ? setDone(t, true) : m.quickSet(t, status))

  const switcher = (
    <>
      <button
        type="button"
        className="btn icon-only"
        aria-label="Templates and lists"
        title="Templates & Lists"
        onClick={() => setTplOpen(true)}
      >
        <Icon name="checklist" size={18} />
      </button>
      <div className="tabs" role="group" aria-label="Layout" style={{ margin: 0 }}>
      {LAYOUTS.map((l) => (
        <button
          key={l.id}
          type="button"
          className="tab icon-only"
          aria-pressed={layout === l.id}
          aria-label={l.label}
          title={l.label}
          onClick={() => setLayout(l.id)}
        >
          <Icon name={l.icon} size={18} />
        </button>
      ))}
    </div>
    </>
  )
  return (
    <>
      <EntityPage
        formatSubtitle={fmt.date}
        key={layout}
        cfg={taskEntity}
        views={viewsFor[layout]}
        toolbar={switcher}
        newDefaults={{ priority: settings.tasks.defaultPriority, status: settings.tasks.defaultStatus }}
        rowLead={
          layout === 'list'
            ? (t) => (
                <input
                  type="checkbox"
                  aria-label={`Mark ${String(t.title)} complete`}
                  checked={t.status === 'completed'}
                  onChange={(e) => void setDone(t, e.target.checked)}
                />
              )
            : undefined
        }
        rowDetail={
          layout === 'list'
            ? (t) => {
                const mine = subs.filter((s) => s.taskId === t.id)
                const doneSubs = mine.filter((s) => Boolean(s.done) || s.status === 'completed').length
                return (
                  <div className="subtasks" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" className="submgr-pill" onClick={() => setSubtaskParentId(t.id)}>
                      <Icon name="tasks" size={12} />
                      {mine.length > 0 ? `${doneSubs}/${mine.length} subtasks` : '+ Subtask'}
                    </button>
                    <button
                      type="button"
                      className="btn sm icon-only"
                      aria-label={`Collaborators for ${String(t.title)}`}
                      title="Collaborators & Assignees"
                      onClick={() => setShareTask(t)}
                    >
                      <Icon name="users" size={14} />
                    </button>
                  </div>
                )
              }
            : undefined
        }
        renderBody={
          layout === 'list'
            ? undefined
            : ({ rows, onEdit, onDelete, onCreate }) => (
                <TaskBoard
                  rows={rows}
                  subs={subs}
                  timeMap={timeMap}
                  statuses={STATUSES}
                  today={today}
                  onStatus={(t, s) => void changeStatus(t, s)}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onCreate={(status) => onCreate({ status })}
                  onSubtasks={(t) => setSubtaskParentId(t.id)}
                  onShare={(t) => setShareTask(t)}
                  onSnooze={(t) => void snoozeTask(t)}
                />
              )
        }
      />
      <TemplatesModal open={tplOpen} initialTab="checklists" onClose={() => setTplOpen(false)} />
      <SharedWithMe entity="tasks" />
      <SubtaskManager
        parent={subtaskParent}
        subtasks={subtaskParent ? subs.filter((s) => s.taskId === subtaskParent.id) : []}
        onClose={() => setSubtaskParentId(null)}
        onParentStatusChange={(parent, nextStatus) => changeStatus(parent, nextStatus)}
      />
      {shareTask && (
        <CollaboratorModal
          open
          entity="tasks"
          recordId={shareTask.id}
          recordTitle={String(shareTask.title)}
          recordSubtitle={typeof shareTask.dueDate === 'string' ? shareTask.dueDate : undefined}
          onClose={() => setShareTask(null)}
        />
      )}
    </>
  )
}
