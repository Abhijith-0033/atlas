import { useEffect, useId, useState } from 'react'
import { Modal } from '@/shared/ui/Modal'

export interface PaletteItem {
  id: string
  group: string
  label: string
  hint?: string
  /** Return 'keep' to leave the palette open (for example to fill the search box). */
  run: () => void | 'keep' | Promise<void | 'keep'>
}
interface Props {
  open: boolean
  onClose: () => void
  query: string
  onQuery: (q: string) => void
  items: PaletteItem[]
  placeholder: string
  emptyText: string
}

/** Keyboard-first list: type to filter, arrows to move, Enter to run, Esc to close. Follows the combobox/listbox pattern. */
export function CommandPalette({ open, onClose, query, onQuery, items, placeholder, emptyText }: Props) {
  const uid = useId()
  const [active, setActive] = useState(0)
  useEffect(() => setActive(0), [query, items.length])
  const run = async (item: PaletteItem | undefined) => {
    if (!item) return
    if ((await item.run()) !== 'keep') onClose()
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => (items.length ? (a + 1) % items.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => (items.length ? (a - 1 + items.length) % items.length : 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      void run(items[active])
    }
  }
  return (
    <Modal open={open} onClose={onClose} labelledBy={`${uid}-title`}>
      <div className="palette">
        <h2 id={`${uid}-title`} className="sr-only">
          Command palette
        </h2>
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls={`${uid}-list`}
          aria-activedescendant={items[active] ? `${uid}-${active}` : undefined}
          aria-autocomplete="list"
          className="palette-input"
          placeholder={placeholder}
          aria-label="Search or run a command"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={onKey}
        />
        <div id={`${uid}-list`} role="listbox" aria-label="Results" className="palette-list">
          {items.length === 0 && <p className="empty small">{emptyText}</p>}
          {items.map((it, i) => (
            <div key={it.id}>
              {(i === 0 || items[i - 1]!.group !== it.group) && (
                <p className="palette-group" role="presentation">
                  {it.group}
                </p>
              )}
              <div
                id={`${uid}-${i}`}
                role="option"
                aria-selected={i === active}
                className="palette-item"
                onMouseMove={() => setActive(i)}
                onClick={() => void run(it)}
              >
                <span>{it.label}</span>
                {it.hint && <small>{it.hint}</small>}
              </div>
            </div>
          ))}
        </div>
        <p className="sr-only" role="status">
          {items.length} {items.length === 1 ? 'result' : 'results'}
        </p>
      </div>
    </Modal>
  )
}
