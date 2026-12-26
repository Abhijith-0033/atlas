import { useId, useState } from 'react'
import { useFormats } from '@/shared/hooks/useT'
import { toDateKey } from '@/shared/lib/date'
import { MonthCalendar } from '@/shared/patterns/MonthCalendar'
import { Icon } from './Icon'
import { Modal } from './Modal'

interface Props {
  id?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  ariaLabel?: string
  variant?: 'field' | 'pill'
  className?: string
}

/** App-styled date picker reusing MonthCalendar inside the shared Modal. Replaces native <input type="date">. */
export function DatePicker({ id, value, onChange, placeholder = 'Pick a date', ariaLabel, variant = 'field', className }: Props) {
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const fmt = useFormats()
  const today = toDateKey()
  const selected = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : today
  const cls = ['app-select', `app-select-${variant}`, className].filter(Boolean).join(' ')

  return (
    <>
      <button
        id={id}
        type="button"
        className={cls}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span className={value ? 'app-select-label' : 'app-select-placeholder'}>{value ? fmt.date(value) : placeholder}</span>
        <Icon name="calendar" size={16} />
      </button>

      <Modal open={open} onClose={() => setOpen(false)} labelledBy={titleId}>
        <h2 id={titleId} style={{ marginBottom: 12 }}>
          {ariaLabel ?? 'Choose date'}
        </h2>
        <MonthCalendar
          selected={selected}
          marks={() => []}
          describe={() => ''}
          onSelect={(date) => {
            onChange(date)
            setOpen(false)
          }}
        />
        <div className="modal-actions" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                onChange(today)
                setOpen(false)
              }}
            >
              Today
            </button>
            {value && (
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  onChange('')
                  setOpen(false)
                }}
              >
                Clear
              </button>
            )}
          </div>
          <button type="button" className="btn cancel" onClick={() => setOpen(false)}>
            Cancel
          </button>
        </div>
      </Modal>
    </>
  )
}
