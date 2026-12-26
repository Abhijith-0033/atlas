import { useState } from 'react'
import { useEntityMutations } from '@/core/createEntityModule'
import { getRecord, useRecords } from '@/core/queries'
import type { Entity } from '@/core/db'
import { APP_DEFAULTS } from '@/core/config/defaults'
import { useAppSettings } from '@/core/settings/store'
import { checkinEntity, habitEntity } from '@/domain/entities'
import { computeStats, targetOf } from '@/domain/habits/streaks'
import { addDays, toDateKey } from '@/shared/lib/date'
import { CollaboratorModal } from '@/shared/patterns/CollaboratorModal'
import { EntityPage } from '@/shared/patterns/EntityPage'
import { SharedWithMe } from '@/shared/patterns/SharedWithMe'
import { Icon } from '@/shared/ui/Icon'
import { useToast } from '@/shared/ui/Toast'
import { HabitDetailModal } from './HabitDetailModal'

/** Unified Habits page: standardized pastel cards with inline check-ins, 28-day strip, Collaborators, and a full Detail View modal. */
export function HabitsPage() {
  const habits = useRecords('habits')
  const checkins = useRecords('checkins')
  const checkinMut = useEntityMutations(checkinEntity)
  const toast = useToast()
  const [settings] = useAppSettings()
  const today = toDateKey()
  const cfg = { ...APP_DEFAULTS.habits, graceDays: settings.habits.graceDays, windowDays: settings.habits.windowDays }

  const [draft, setDraft] = useState<Record<string, string>>({})
  const [detailId, setDetailId] = useState<string | null>(null)
  const [shareHabit, setShareHabit] = useState<Entity | null>(null)
  const [editCb, setEditCb] = useState<((r: Entity) => void) | null>(null)
  const [deleteCb, setDeleteCb] = useState<((r: Entity) => void) | null>(null)

  const detailHabit = detailId ? (habits.find((h) => h.id === detailId) ?? null) : null
  const fresh = (id: string) => getRecord('checkins', id)

  const setValue = async (h: Entity, value: number) => {
    const existing = checkins.find((c) => c.habitId === h.id && c.date === today)
    const body = { habitId: h.id, date: today, value }
    if (!existing) {
      const rec = await checkinMut.createRecord(body)
      toast.push(`${String(h.name)} logged`, async () => {
        const r = await fresh(rec.id)
        if (r) await checkinMut.remove(r)
      })
      return
    }
    const prev = Number(existing.value)
    await checkinMut.update(existing, body)
    toast.push(`${String(h.name)} updated`, async () => {
      const r = await fresh(existing.id)
      if (r) await checkinMut.update(r, { ...body, value: prev })
    })
  }

  const clearToday = async (h: Entity) => {
    const existing = checkins.find((c) => c.habitId === h.id && c.date === today)
    if (!existing) return
    await checkinMut.remove(existing)
    toast.push('Check-in removed', async () => {
      const r = await fresh(existing.id)
      if (r) await checkinMut.restore(r)
    })
  }

  return (
    <>
      <EntityPage
        cfg={habitEntity}
        renderBody={({ rows, onEdit, onDelete }) => {
          if (rows.length === 0) return <p className="empty">No habits yet. Tap + to create your first habit.</p>
          return (
            <div className="habits-grid">
              {rows.map((h) => {
                const mine = checkins.filter((c) => c.habitId === h.id).map((c) => ({ date: String(c.date), value: Number(c.value) }))
                const target = targetOf(h)
                const stats = computeStats(mine, target, today, toDateKey(new Date(h.createdAt)), cfg)
                const todayValue = mine.filter((c) => c.date === today).reduce((a, c) => a + c.value, 0)
                const complete = todayValue >= target
                const strip = Array.from({ length: cfg.stripDays }, (_, i) => addDays(today, i - (cfg.stripDays - 1)))
                const byDay = new Map<string, number>()
                mine.forEach((c) => byDay.set(c.date, (byDay.get(c.date) ?? 0) + c.value))

                const openDetail = () => {
                  setEditCb(() => onEdit)
                  setDeleteCb(() => onDelete)
                  setDetailId(h.id)
                }

                return (
                  <article className="habit-card" key={h.id} data-complete={complete}>
                    <div className="habit-card-top">
                      <button type="button" className="note-card-open" onClick={openDetail}>
                        <h3 className="habit-card-title">{String(h.name)}</h3>
                        <div className="meta" style={{ marginTop: 4 }}>
                          <span className="chip p-low">{stats.current}-day streak</span>
                          <span className="chip p-normal">{stats.windowPct}%</span>
                          {h.kind !== 'yes_no' && (
                            <span className="chip p-high">
                              {todayValue} / {target} {String(h.unit ?? '')}
                            </span>
                          )}
                        </div>
                      </button>

                      {h.kind === 'yes_no' ? (
                        <button
                          type="button"
                          className={complete ? 'btn cancel icon-only' : 'btn create icon-only'}
                          aria-label={complete ? `Undo ${String(h.name)} today` : `Check in ${String(h.name)}`}
                          title={complete ? 'Undo today' : 'Check in'}
                          onClick={() => void (complete ? clearToday(h) : setValue(h, 1))}
                        >
                          <Icon name={complete ? 'undo' : 'check'} size={18} strokeWidth={2.5} />
                        </button>
                      ) : (
                        <div className="habit-num-entry">
                          <input
                            className="num habit-num-input"
                            type="number"
                            min={0}
                            aria-label={`Value for ${String(h.name)}`}
                            placeholder={String(target)}
                            value={draft[h.id] ?? ''}
                            onChange={(e) => setDraft({ ...draft, [h.id]: e.target.value })}
                          />
                          <button
                            type="button"
                            className="btn sm create icon-only"
                            aria-label={`Log ${String(h.name)}`}
                            title="Log check-in"
                            disabled={!draft[h.id]}
                            onClick={() => {
                              void setValue(h, Number(draft[h.id]))
                              setDraft({ ...draft, [h.id]: '' })
                            }}
                          >
                            <Icon name="plus" size={16} strokeWidth={2.5} />
                          </button>
                        </div>
                      )}
                    </div>

                    <div
                      className="strip"
                      style={{ maxWidth: '100%' }}
                      role="img"
                      aria-label={`${stats.completedDays} of ${stats.completedDays + stats.missedDays} tracked days completed`}
                    >
                      {strip.map((d) => (
                        <span key={d} title={d} className={(byDay.get(d) ?? 0) >= target ? 'done' : ''} />
                      ))}
                    </div>

                    <div className="note-card-foot">
                      <button
                        type="button"
                        className="btn sm icon-only"
                        aria-label={`View details for ${String(h.name)}`}
                        title="View details & heatmap"
                        onClick={openDetail}
                      >
                        <Icon name="reports" size={14} />
                      </button>
                      <div className="note-icon-group">
                        <button
                          type="button"
                          className="btn sm icon-only"
                          aria-label={`Collaborators for ${String(h.name)}`}
                          title="Collaborators"
                          onClick={() => setShareHabit(h)}
                        >
                          <Icon name="users" size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn sm edit icon-only"
                          aria-label={`Edit ${String(h.name)}`}
                          title="Edit"
                          onClick={() => onEdit(h)}
                        >
                          <Icon name="edit" size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn sm cancel icon-only"
                          aria-label={`Delete ${String(h.name)}`}
                          title="Delete"
                          onClick={() => onDelete(h)}
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )
        }}
      />

      <SharedWithMe entity="habits" />

      <HabitDetailModal
        habit={detailHabit}
        checkins={checkins}
        onClose={() => setDetailId(null)}
        onEdit={(h) => editCb?.(h)}
        onDelete={(h) => deleteCb?.(h)}
        onShare={(h) => setShareHabit(h)}
        onToggleToday={async (h, isComplete) => {
          if (isComplete) await clearToday(h)
          else await setValue(h, 1)
        }}
      />

      {shareHabit && (
        <CollaboratorModal
          open
          entity="habits"
          recordId={shareHabit.id}
          recordTitle={String(shareHabit.name ?? shareHabit.title ?? 'Habit')}
          onClose={() => setShareHabit(null)}
        />
      )}
    </>
  )
}
