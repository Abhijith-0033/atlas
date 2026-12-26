import { useId, useState } from 'react'
import { Icon } from './Icon'
import { Modal } from './Modal'

export interface SelectOption {
  value: string
  label: string
}

interface Props {
  id?: string
  value: string
  options: readonly SelectOption[]
  onChange: (value: string) => void
  placeholder?: string
  ariaLabel?: string
  title?: string
  variant?: 'field' | 'ghost' | 'pill'
  className?: string
  disabled?: boolean
}

/** App-styled dropdown selector using the shared Modal (bottom-sheet on mobile, centered card on desktop). Replaces native <select>. */
export function AppSelect({
  id,
  value,
  options,
  onChange,
  placeholder = 'Select…',
  ariaLabel,
  title,
  variant = 'field',
  className,
  disabled,
}: Props) {
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const selected = options.find((o) => o.value === value)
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
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <span className={selected ? 'app-select-label' : 'app-select-placeholder'}>{selected ? selected.label : placeholder}</span>
        <Icon name="chevronDown" size={16} />
      </button>

      <Modal open={open} onClose={() => setOpen(false)} labelledBy={titleId}>
        <h2 id={titleId} style={{ marginBottom: 12 }}>
          {title ?? ariaLabel ?? placeholder}
        </h2>
        <div className="app-select-list" role="listbox" aria-label={ariaLabel ?? title ?? placeholder}>
          {options.map((o) => {
            const active = o.value === value
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={active}
                className={active ? 'app-select-option active' : 'app-select-option'}
                onClick={() => {
                  onChange(o.value)
                  setOpen(false)
                }}
              >
                <span>{o.label}</span>
                {active && <Icon name="check" size={16} strokeWidth={2.5} />}
              </button>
            )
          })}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn cancel" onClick={() => setOpen(false)}>
            Cancel
          </button>
        </div>
      </Modal>
    </>
  )
}
