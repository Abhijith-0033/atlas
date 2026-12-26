import { formatMonthName, parseMonth, type MonthSummary } from '@/domain/journal/diary'
import { Icon } from '@/shared/ui/Icon'

interface Props {
  months: MonthSummary[]
  currentMonth: string
  onSelect: (month: string) => void
  onCreateMonth: () => void
}

/** Month cover grid matching the source Journal's MonthGridView, styled with Atlas's soft pastel theme. */
export function MonthGrid({ months, currentMonth, onSelect, onCreateMonth }: Props) {
  return (
    <section aria-labelledby="journal-heading">
      <header className="page-top">
        <div>
          <h1 id="journal-heading" style={{ margin: 0 }}>
            My Journal
          </h1>
          <p className="note" style={{ margin: '4px 0 0' }}>
            Select a month to open your diary and goal tracker.
          </p>
        </div>
        <button
          type="button"
          className="btn create icon-only"
          aria-label="New month journal"
          title="New month"
          onClick={onCreateMonth}
        >
          <Icon name="plus" size={20} strokeWidth={2.4} />
        </button>
      </header>
      <div className="journal-grid">
        {months.map((s) => {
          const isCurrent = s.month === currentMonth
          const { year } = parseMonth(s.month)
          return (
            <button
              key={s.month}
              type="button"
              className="journal-cover"
              data-current={isCurrent}
              onClick={() => onSelect(s.month)}
              aria-label={`Open ${formatMonthName(s.month)} ${year}: ${s.entryCount} entries, ${s.goalCount} goals`}
            >
              <div>
                <div className="journal-cover-month">{formatMonthName(s.month)}</div>
                <div className="journal-cover-year">{year}</div>
              </div>
              <div className="journal-cover-meta">
                <span>
                  <i className="journal-dot sage" aria-hidden="true" />
                  {s.entryCount} {s.entryCount === 1 ? 'entry' : 'entries'}
                </span>
                <span>
                  <i className="journal-dot peach" aria-hidden="true" />
                  {s.goalCount} {s.goalCount === 1 ? 'goal' : 'goals'}
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
