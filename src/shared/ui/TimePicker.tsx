import { useId, useState } from 'react'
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

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'))

function parseTime(v: string): [string, string] {
  const m = /^(\d{2}):(\d{2})$/.exec(v)
  return m ? [m[1]!, m[2]!] : ['09', '00']
}

/** App-styled time picker inside the shared Modal. Replaces native <input type="time">. */
export function TimePicker({ id, value, onChange, placeholder = 'Pick a time', ariaLabel, variant = 'field', className }: Props) {
  const [open, setOpen] = useState(false)
  const [hour, setHour] = useState('09')
  const [minute, setMinute] = useState('00')
  const titleId = useId()
  const cls = ['app-select', `app-select-${variant}`, className].filter(Boolean).join(' ')

  const openModal = () => {
    const [h, m] = parseTime(value)
    setHour(h)
    setMinute(m)
    setOpen(true)
  }

  return (
    <>
      <button
        id={id}
        type="button"
        className={cls}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={openModal}
      >
        <span className={value ? 'app-select-label' : 'app-select-placeholder'}>{value || placeholder}</span>
        <Icon name="clock" size={16} />
      </button>

      <Modal open={open} onClose={() => setOpen(false)} labelledBy={titleId}>
        <h2 id={titleId} style={{ marginBottom: 8 }}>
          {ariaLabel ?? 'Choose time'}
        </h2>
        <p className="time-preview" aria-live="polite">
          {hour}:{minute}
        </p>
        <div className="time-cols">
          <div>
            <div className="time-col-label">Hour</div>
            <div className="time-grid" role="group" aria-label="Hour">
              {HOURS.map((h) => (
                <button
                  key={h}
                  type="button"
                  className={h === hour ? 'time-chip active' : 'time-chip'}
                  aria-pressed={h === hour}
                  onClick={() => setHour(h)}
                >
                  {h}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="time-col-label">Minute</div>
            <div className="time-grid" role="group" aria-label="Minute">
              {MINUTES.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={m === minute ? 'time-chip active' : 'time-chip'}
                  aria-pressed={m === minute}
                  onClick={() => setMinute(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn cancel" onClick={() => setOpen(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              onChange(`${hour}:${minute}`)
              setOpen(false)
            }}
          >
            Set {hour}:{minute}
          </button>
        </div>
      </Modal>
    </>
  )
}
