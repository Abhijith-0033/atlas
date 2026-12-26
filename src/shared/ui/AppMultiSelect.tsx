import { useId, useMemo, useState } from 'react'
import { Icon } from './Icon'
import { Modal } from './Modal'

export interface MultiOption {
  value: string
  label: string
  subtitle?: string
}

interface Props {
  id?: string
  values: readonly string[]
  options: readonly MultiOption[]
  onChange: (next: string[]) => void
  placeholder?: string
  ariaLabel?: string
  title?: string
}

/** Searchable multi-select dropdown inside the shared Modal. Ideal for linking many tasks/habits to a goal without cluttering the form. */
export function AppMultiSelect({
  id,
  values,
  options,
  onChange,
  placeholder = 'Select items…',
  ariaLabel,
  title,
}: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const titleId = useId()
  const selectedSet = useMemo(() => new Set(values), [values])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) => o.label.toLowerCase().includes(q) || (o.subtitle && o.subtitle.toLowerCase().includes(q)))
  }, [options, query])

  const summary = useMemo(() => {
    if (values.length === 0) return null
    const names = options.filter((o) => selectedSet.has(o.value)).map((o) => o.label)
    if (names.length === 0) return `${values.length} selected`
    if (names.length <= 2) return names.join(', ')
    return `${names.length} selected · ${names.slice(0, 2).join(', ')}…`
  }, [values, options, selectedSet])

  const toggle = (val: string) => {
    const next = new Set(selectedSet)
    if (next.has(val)) next.delete(val)
    else next.add(val)
    onChange([...next])
  }

  return (
    <>
      <button
        id={id}
        type="button"
        className="app-select app-select-field"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setQuery('')
          setOpen(true)
        }}
      >
        <span className={summary ? 'app-select-label' : 'app-select-placeholder'}>{summary ?? placeholder}</span>
        <Icon name="chevronDown" size={16} />
      </button>

      <Modal open={open} onClose={() => setOpen(false)} labelledBy={titleId}>
        <h2 id={titleId} style={{ marginBottom: 10 }}>
          {title ?? ariaLabel ?? placeholder}
        </h2>
        <input
          className="palette-input"
          style={{ width: '100%', marginBottom: 12 }}
          placeholder="Search…"
          aria-label={`Search ${title ?? ariaLabel ?? 'options'}`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
        <div className="app-select-list" role="group" aria-label={ariaLabel ?? title ?? placeholder}>
          {filtered.length === 0 ? (
            <p className="empty small" style={{ padding: '16px 0' }}>
              {options.length === 0 ? 'Nothing to link yet.' : 'No matches found.'}
            </p>
          ) : (
            filtered.map((o) => {
              const checked = selectedSet.has(o.value)
              return (
                <label key={o.value} className={checked ? 'app-select-option active' : 'app-select-option'} style={{ cursor: 'pointer' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                    <input type="checkbox" checked={checked} onChange={() => toggle(o.value)} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.label}</span>
                  </span>
                  {o.subtitle && <small style={{ opacity: 0.75 }}>{o.subtitle}</small>}
                </label>
              )
            })
          )}
        </div>
        <div className="modal-actions" style={{ justifyContent: 'space-between' }}>
          <button type="button" className="btn sm cancel" disabled={values.length === 0} onClick={() => onChange([])}>
            Clear ({values.length})
          </button>
          <button type="button" className="btn primary" onClick={() => setOpen(false)}>
            Done
          </button>
        </div>
      </Modal>
    </>
  )
}
