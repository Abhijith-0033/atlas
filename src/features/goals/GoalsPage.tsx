import { useState } from 'react'
import { useEntityMutations } from '@/core/createEntityModule'
import type { Entity } from '@/core/db'
import { useFormats } from '@/shared/hooks/useT'
import { useRecordSets } from '@/core/queries'
import { useAppSettings } from '@/core/settings/store'
import { goalEntity, milestoneEntity } from '@/domain/entities'
import { daysLeft, goalProgress, habitConsistency } from '@/domain/goals/progress'
import { toDateKey } from '@/shared/lib/date'
import { Icon } from '@/shared/ui/Icon'
import { ChildChecklist } from '@/shared/patterns/ChildChecklist'
import { ProgressRing } from '@/shared/patterns/ProgressRing'
import { EntityPage, type EntityView } from '@/shared/patterns/EntityPage'
import { CollaboratorModal } from '@/shared/patterns/CollaboratorModal'
import { SharedWithMe } from '@/shared/patterns/SharedWithMe'

const views: EntityView[] = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'active', label: 'Active', test: (r) => r.status === 'active' },
  { id: 'achieved', label: 'Achieved', test: (r) => r.status === 'achieved' },
  { id: 'paused', label: 'Paused', test: (r) => r.status === 'paused' },
]

function dueText(left: number | null): string | null {
  if (left === null) return null
  if (left === 0) return 'Due today'
  return left > 0 ? `${left} ${left === 1 ? 'day' : 'days'} left` : `${-left} ${left === -1 ? 'day' : 'days'} overdue`
}

/** Long-term goals styled like the reference Projects screen, with circular progress rings and expandable checklists. */
export function GoalsPage() {
  const m = useEntityMutations(goalEntity)
  const fmt = useFormats()
  const data = useRecordSets(['milestones', 'tasks', 'habits', 'checkins'] as const)
  const [settings] = useAppSettings()
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [shareGoal, setShareGoal] = useState<Entity | null>(null)
  const today = toDateKey()

  return (
    <>
      <EntityPage
        formatSubtitle={fmt.date}
        cfg={goalEntity}
        views={views}
        renderBody={({ rows, onEdit, onDelete }) => {
        if (rows.length === 0) return <p className="empty">Nothing here. Add a goal or change the view.</p>
        return (
          <div>
            {rows.map((g) => {
              const p = data
                ? goalProgress(g, data.milestones, data.tasks)
                : { pct: null, done: 0, total: 0, milestones: { done: 0, total: 0 }, tasks: { done: 0, total: 0 } }
              const left = g.status === 'achieved' ? null : dueText(daysLeft(g.targetDate, today))
              const taskIds = new Set(Array.isArray(g.taskIds) ? (g.taskIds as string[]) : [])
              const habitIds = new Set(Array.isArray(g.habitIds) ? (g.habitIds as string[]) : [])
              const tasks = data ? data.tasks.filter((t) => taskIds.has(t.id)) : []
              const habits = data ? data.habits.filter((h) => habitIds.has(h.id)) : []
              const isOpen = !!expanded[g.id]
              const ringTone = g.status === 'achieved' ? 'sage' : g.status === 'paused' ? 'mauve' : 'sage'

              return (
                <article key={g.id} className="project-card" style={{ display: 'block' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
                    <div className="project-card-main">
                      <h2 className="project-card-title">{String(g.title)}</h2>
                      {!!g.description && <p className="project-card-sub">{String(g.description)}</p>}
                      <div className="project-card-foot">
                        {typeof g.targetDate === 'string' && g.targetDate && (
                          <span>
                            <Icon name="calendar" size={14} />
                            {fmt.date(g.targetDate)}
                            {left && <strong className={left.includes('overdue') ? 'due overdue' : undefined}> · {left}</strong>}
                          </span>
                        )}
                        <span>
                          <Icon name="tasks" size={14} />
                          {p.total} {p.total === 1 ? 'item' : 'items'}
                          {p.total > 0 ? ` (${p.done} done)` : ''}
                        </span>
                      </div>
                      <div className="project-card-actions">
                        <button
                          type="button"
                          className={isOpen ? 'btn sm icon-only active-mauve' : 'btn sm icon-only'}
                          aria-expanded={isOpen}
                          aria-label={isOpen ? 'Hide milestones' : 'Show milestones'}
                          title={isOpen ? 'Hide milestones' : 'Milestones'}
                          onClick={() => setExpanded((prev) => ({ ...prev, [g.id]: !prev[g.id] }))}
                        >
                          <Icon name="tasks" size={14} />
                        </button>
                        <button
                          type="button"
                          className={g.status === 'achieved' ? 'btn sm cancel icon-only' : 'btn sm create icon-only'}
                          aria-label={g.status === 'achieved' ? 'Reopen goal' : 'Mark achieved'}
                          title={g.status === 'achieved' ? 'Reopen' : 'Mark achieved'}
                          onClick={() => void m.quickSet(g, g.status === 'achieved' ? 'active' : 'achieved')}
                        >
                          <Icon name={g.status === 'achieved' ? 'undo' : 'check'} size={14} strokeWidth={2.4} />
                        </button>
                        <button
                          type="button"
                          className="btn sm icon-only"
                          aria-label={`Collaborators for ${String(g.title)}`}
                          title="Collaborators"
                          onClick={() => setShareGoal(g)}
                        >
                          <Icon name="users" size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn sm edit icon-only"
                          aria-label={`Edit ${String(g.title)}`}
                          title="Edit"
                          onClick={() => onEdit(g)}
                        >
                          <Icon name="edit" size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn sm cancel icon-only"
                          aria-label={`Delete ${String(g.title)}`}
                          title="Delete"
                          onClick={() => onDelete(g)}
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                    </div>
                    <ProgressRing percent={p.pct ?? (g.status === 'achieved' ? 100 : 0)} tone={ringTone} />
                  </div>

                  {isOpen && data && (
                    <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
                      <ChildChecklist
                        cfg={milestoneEntity}
                        parentField="goalId"
                        parent={g}
                        items={data.milestones.filter((x) => x.goalId === g.id)}
                        noun="milestone"
                        dateField="dueDate"
                      />
                      {tasks.length > 0 && (
                        <ul className="linked" aria-label="Linked tasks">
                          {tasks.map((t) => (
                            <li key={t.id}>
                              {String(t.title)} <small>· {String(t.status).replace('_', ' ')}</small>
                            </li>
                          ))}
                        </ul>
                      )}
                      {habits.length > 0 && (
                        <ul className="linked" aria-label="Linked habits">
                          {habits.map((h) => {
                            const c = habitConsistency(h, data.checkins, today, settings.habits.windowDays, settings.habits.graceDays)
                            return (
                              <li key={h.id}>
                                {String(h.name)}{' '}
                                <small>
                                  · {c.windowPct}% of the last {settings.habits.windowDays} days, {c.current}-day streak
                                </small>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )
      }}
      />
      <SharedWithMe entity="goals" />
      {shareGoal && (
        <CollaboratorModal
          open
          entity="goals"
          recordId={shareGoal.id}
          recordTitle={String(shareGoal.title)}
          onClose={() => setShareGoal(null)}
        />
      )}
    </>
  )
}
