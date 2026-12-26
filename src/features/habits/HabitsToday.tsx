import { useState } from 'react'
import { useRecords, getRecord } from '@/core/queries'
import type { Entity } from '@/core/db'
import { APP_DEFAULTS } from '@/core/config/defaults'
import { useAppSettings } from '@/core/settings/store'
import { useEntityList, useEntityMutations } from '@/core/createEntityModule'
import { addDays, toDateKey } from '@/shared/lib/date'
import { useToast } from '@/shared/ui/Toast'
import { Icon } from '@/shared/ui/Icon'
import { checkinEntity, habitEntity } from '@/domain/entities'
import { computeStats, targetOf } from '@/domain/habits/streaks'

export function HabitsToday() {
  const habits = useEntityList(habitEntity, false, '')
  const all = useRecords('checkins')
  const m = useEntityMutations(checkinEntity)
  const toast = useToast()
  const [draft, setDraft] = useState<Record<string, string>>({})
  const today = toDateKey()
  const [settings] = useAppSettings()
  const cfg = { ...APP_DEFAULTS.habits, graceDays: settings.habits.graceDays, windowDays: settings.habits.windowDays }
  const fresh = (id: string) => getRecord('checkins', id)

  const setValue = async (h: Entity, value: number) => {
    const existing = all.find((c) => c.habitId === h.id && c.date === today)
    const body = { habitId: h.id, date: today, value }
    if (!existing) {
      const rec = await m.createRecord(body)
      toast.push(`${String(h.name)} logged`, async () => {
        const r = await fresh(rec.id)
        if (r) await m.remove(r)
      })
      return
    }
    const prev = Number(existing.value)
    await m.update(existing, body)
    toast.push(`${String(h.name)} updated`, async () => {
      const r = await fresh(existing.id)
      if (r) await m.update(r, { ...body, value: prev })
    })
  }
  const clear = async (h: Entity) => {
    const existing = all.find((c) => c.habitId === h.id && c.date === today)
    if (!existing) return
    await m.remove(existing)
    toast.push('Check-in removed', async () => {
      const r = await fresh(existing.id)
      if (r) await m.restore(r)
    })
  }

  if (habits.length === 0) return null
  return (
    <section aria-labelledby="today-h">
      <h1 id="today-h">Today</h1>
      {habits.map((h) => {
        const mine = all.filter((c) => c.habitId === h.id).map((c) => ({ date: String(c.date), value: Number(c.value) }))
        const target = targetOf(h)
        const stats = computeStats(mine, target, today, toDateKey(new Date(h.createdAt)), cfg)
        const todayValue = mine.filter((c) => c.date === today).reduce((a, c) => a + c.value, 0)
        const complete = todayValue >= target
        const strip = Array.from({ length: cfg.stripDays }, (_, i) => addDays(today, i - (cfg.stripDays - 1)))
        const byDay = new Map<string, number>()
        mine.forEach((c) => byDay.set(c.date, (byDay.get(c.date) ?? 0) + c.value))
        return (
          <div className="habit" key={h.id}>
            <div className="row" style={{ borderBottom: 0 }}>
              <div className="grow">
                <strong>{String(h.name)}</strong>
                <div>
                  <small>
                    {stats.current}-day streak, best {stats.longest}, {stats.windowPct}% of the last {cfg.windowDays} days
                  </small>
                </div>
              </div>
              {h.kind === 'yes_no' ? (
                complete ? (
                  <button
                    type="button"
                    className="btn cancel icon-only"
                    aria-label={`Undo ${String(h.name)} today`}
                    title="Undo today"
                    onClick={() => void clear(h)}
                  >
                    <Icon name="undo" size={18} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn create icon-only"
                    aria-label={`Mark ${String(h.name)} done`}
                    title="Mark done"
                    onClick={() => void setValue(h, 1)}
                  >
                    <Icon name="check" size={18} strokeWidth={2.5} />
                  </button>
                )
              ) : (
                <>
                  <input
                    className="num"
                    type="number"
                    min={0}
                    aria-label={`Value for ${String(h.name)}`}
                    placeholder={`${todayValue} / ${target} ${String(h.unit ?? '')}`}
                    value={draft[h.id] ?? ''}
                    onChange={(e) => setDraft({ ...draft, [h.id]: e.target.value })}
                  />
                  <button
                    type="button"
                    className="btn create icon-only"
                    aria-label={`Log ${String(h.name)}`}
                    title="Log"
                    disabled={!draft[h.id]}
                    onClick={() => {
                      void setValue(h, Number(draft[h.id]))
                      setDraft({ ...draft, [h.id]: '' })
                    }}
                  >
                    <Icon name="plus" size={18} strokeWidth={2.5} />
                  </button>
                </>
              )}
            </div>
            <div
              className="strip"
              role="img"
              aria-label={`${stats.completedDays} of ${stats.completedDays + stats.missedDays} tracked days completed`}
            >
              {strip.map((d) => (
                <span key={d} title={d} className={(byDay.get(d) ?? 0) >= target ? 'done' : ''} />
              ))}
            </div>
          </div>
        )
      })}
    </section>
  )
}
