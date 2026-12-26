import { useFormats } from '@/shared/hooks/useT'
import type { DayEvent } from '@/domain/calendar/events'

const KIND = { task: 'Task', goal: 'Goal', habit: 'Habit', reminder: 'Reminder' } as const
const STATUS = { open: '', done: 'Done', overdue: 'Overdue', missed: 'Missed' } as const

interface Props {
  events: DayEvent[]
  onOpen: (targetKey: DayEvent['targetKey']) => void
  showDate?: boolean
  empty?: string
}

/** One list used by the month detail, day, week and agenda views. */
export function DayEvents({ events, onOpen, showDate, empty }: Props) {
  const fmt = useFormats()
  if (events.length === 0) return empty ? <p className="empty small">{empty}</p> : null
  return (
    <>
      {events.map((e, i) => (
        <div className="row" key={`${e.kind}-${e.date}-${e.title}-${i}`}>
          <i className={`mk ${e.kind === 'habit' && e.status === 'missed' ? 'missed' : e.kind}`} aria-hidden="true" />
          <div className="grow">
            <strong>{e.title}</strong>
            <div>
              <small>{[KIND[e.kind], STATUS[e.status], showDate ? fmt.date(e.date) : '', e.detail].filter(Boolean).join(' · ')}</small>
            </div>
          </div>
          <button className="btn" onClick={() => onOpen(e.targetKey)}>
            Open
          </button>
        </div>
      ))}
    </>
  )
}
