import { useState } from 'react'
import { useFormats, useT } from '@/shared/hooks/useT'
import type { MessageKey } from '@/domain/i18n/catalogs'
import { useRecordSets } from '@/core/queries'
import { useAppSettings } from '@/core/settings/store'
import { APP_DEFAULTS } from '@/core/config/defaults'
import { eventsForDay, marksFor, overdueItems, type Layers } from '@/domain/calendar/events'
import { weekOf } from '@/domain/calendar/grid'
import { addDays, toDateKey } from '@/shared/lib/date'
import { useNav } from '@/app/nav'
import { MonthCalendar } from '@/shared/patterns/MonthCalendar'
import { DayEvents } from './DayEvents'

type View = 'month' | 'week' | 'day' | 'agenda'
const VIEWS: { id: View; label: string }[] = [
  { id: 'month', label: 'Month' },
  { id: 'week', label: 'Week' },
  { id: 'day', label: 'Day' },
  { id: 'agenda', label: 'Agenda' },
]
const LAYER_LABELS: { key: keyof Layers; label: string; shape: string }[] = [
  { key: 'tasks', label: 'Tasks due', shape: 'task' },
  { key: 'goals', label: 'Goals', shape: 'goal' },
  { key: 'habits', label: 'Habits', shape: 'habit' },
  { key: 'reminders', label: 'Reminders', shape: 'reminder' },
]
const KEYS = ['tasks', 'notes', 'habits', 'checkins', 'notifications', 'goals', 'milestones'] as const

/** One calendar for everything dated, in four views over the same real records. */
export function CalendarPage() {
  const data = useRecordSets(KEYS)
  const nav = useNav()
  const t = useT()
  const fmt = useFormats()
  const [settings] = useAppSettings()
  const today = toDateKey()
  const [picked, setPicked] = useState<View | null>(null)
  const view = picked ?? settings.general.calendarView
  const [selected, setSelected] = useState(today)
  const [layers, setLayers] = useState<Layers>({ tasks: true, goals: true, habits: true, reminders: true })
  if (!data) return null
  const events = (date: string) => eventsForDay(data, date, today, layers)
  const open = (key: string) => nav.go(key)
  const step = view === 'week' ? 7 : 1

  const header = (
    <div className="cal-head">
      <button className="btn" aria-label={`Previous ${view}`} onClick={() => setSelected(addDays(selected, -step))}>
        ‹
      </button>
      <strong aria-live="polite">
        {view === 'week'
          ? `${fmt.day(weekOf(selected, settings.general.weekStart)[0]!, { month: 'short', day: 'numeric' })} – ${fmt.day(weekOf(selected, settings.general.weekStart)[6]!, { month: 'short', day: 'numeric' })}`
          : fmt.day(selected)}
      </strong>
      <button className="btn" aria-label={`Next ${view}`} onClick={() => setSelected(addDays(selected, step))}>
        ›
      </button>
      <button className="btn" onClick={() => setSelected(today)}>
        {t('common.today')}
      </button>
    </div>
  )

  let body
  if (view === 'month') {
    const day = events(selected)
    body = (
      <>
        <MonthCalendar
          selected={selected}
          onSelect={setSelected}
          marks={(date) => marksFor(events(date))}
          describe={(date) => {
            const n = events(date).length
            return `${n} ${n === 1 ? 'item' : 'items'}`
          }}
        />
        <h2 className="day-title">{fmt.day(selected)}</h2>
        <DayEvents events={day} onOpen={open} empty="Nothing on this day." />
      </>
    )
  } else if (view === 'day') {
    body = (
      <>
        {header}
        <DayEvents events={events(selected)} onOpen={open} empty="Nothing on this day." />
      </>
    )
  } else if (view === 'week') {
    body = (
      <>
        {header}
        <div className="week">
          {weekOf(selected, settings.general.weekStart).map((date) => (
            <section key={date} className="week-day" aria-label={fmt.day(date)} data-today={date === today}>
              <h3>
                <button
                  className="link"
                  onClick={() => {
                    setSelected(date)
                    setPicked('day')
                  }}
                >
                  {fmt.day(date, { weekday: 'short', day: 'numeric' })}
                </button>
              </h3>
              <DayEvents events={events(date)} onOpen={open} empty="Nothing" />
            </section>
          ))}
        </div>
      </>
    )
  } else {
    const days = Array.from({ length: APP_DEFAULTS.calendar.agendaDays }, (_, i) => addDays(today, i))
      .map((date) => ({ date, list: events(date) }))
      .filter((x) => x.list.length > 0)
    const late = overdueItems(data, today, layers)
    body = (
      <>
        {late.length > 0 && (
          <section aria-label={t('calendar.overdue')}>
            <h2 className="day-title">{t('calendar.overdue')}</h2>
            <DayEvents events={late} onOpen={open} showDate />
          </section>
        )}
        {days.map(({ date, list }) => (
          <section key={date} aria-label={fmt.day(date)}>
            <h2 className="day-title">
              {date === today ? t('common.today') : date === addDays(today, 1) ? t('calendar.tomorrow') : fmt.day(date)}
            </h2>
            <DayEvents events={list} onOpen={open} />
          </section>
        ))}
        {days.length === 0 && late.length === 0 && <p className="empty">Nothing in the next {APP_DEFAULTS.calendar.agendaDays} days.</p>}
      </>
    )
  }

  return (
    <section>
      <h1>Calendar</h1>
      <div className="bar">
        <div className="tabs" role="group" aria-label="View" style={{ margin: 0 }}>
          {VIEWS.map((v) => (
            <button key={v.id} className="tab" aria-pressed={view === v.id} onClick={() => setPicked(v.id)}>
              {t(`calendar.${v.id}` as MessageKey)}
            </button>
          ))}
        </div>
      </div>
      <div className="bar">
        {LAYER_LABELS.map((l) => (
          <label key={l.key} className="check">
            <input type="checkbox" checked={layers[l.key]} onChange={(e) => setLayers({ ...layers, [l.key]: e.target.checked })} />
            <i className={`mk ${l.shape}`} aria-hidden="true" />
            <span>{l.label}</span>
          </label>
        ))}
      </div>
      {body}
    </section>
  )
}
