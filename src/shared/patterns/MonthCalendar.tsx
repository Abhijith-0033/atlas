import { useState } from 'react'
import { useFormats, useT } from '@/shared/hooks/useT'
import { useAppSettings } from '@/core/settings/store'
import { monthGrid } from '@/domain/calendar/grid'
import type { Mark } from '@/domain/calendar/events'
import { toDateKey } from '@/shared/lib/date'

const dayName = (i: number, locale: string) =>
  new Date(Date.UTC(2023, 0, 1 + i)).toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' }) // 2023-01-01 is a Sunday

interface Props {
  marks: (date: string) => Mark[]
  describe: (date: string) => string
  selected: string
  onSelect: (date: string) => void
}

/** Month grid with arrow navigation, week start from settings, and per-day markers. Content is supplied by the caller. */
export function MonthCalendar({ marks, describe, selected, onSelect }: Props) {
  const today = toDateKey()
  const t = useT()
  const fmt = useFormats()
  const [settings] = useAppSettings()
  const weekStart = settings.general.weekStart
  const [cursor, setCursor] = useState({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 })
  const shift = (n: number) => {
    const t = cursor.y * 12 + cursor.m + n
    setCursor({ y: Math.floor(t / 12), m: t % 12 })
  }
  const label = new Date(Date.UTC(cursor.y, cursor.m, 1)).toLocaleDateString(fmt.locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return (
    <div>
      <div className="cal-head">
        <button className="btn" aria-label="Previous month" onClick={() => shift(-1)}>
          ‹
        </button>
        <strong aria-live="polite">{label}</strong>
        <button className="btn" aria-label="Next month" onClick={() => shift(1)}>
          ›
        </button>
        <button
          className="btn"
          onClick={() => {
            setCursor({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 })
            onSelect(today)
          }}
        >
          {t('common.today')}
        </button>
      </div>
      <div className="cal" role="grid" aria-label={label}>
        <div className="cal-row" role="row">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <span key={i} role="columnheader" className="cal-dow">
              {dayName((i + weekStart) % 7, fmt.locale)}
            </span>
          ))}
        </div>
        {monthGrid(cursor.y, cursor.m, weekStart).map((w) => (
          <div className="cal-row" role="row" key={w[0]!.date}>
            {w.map((c) => (
              <button
                key={c.date}
                role="gridcell"
                className="cal-cell"
                data-out={!c.inMonth}
                aria-selected={c.date === selected}
                aria-current={c.date === today ? 'date' : undefined}
                aria-label={`${c.date}. ${describe(c.date)}`}
                onClick={() => onSelect(c.date)}
              >
                <span>{Number(c.date.slice(8))}</span>
                <span className="dots" aria-hidden="true">
                  {marks(c.date).map((m) => (
                    <i key={m} className={`mk ${m}`} />
                  ))}
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
