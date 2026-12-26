import { useState, type FormEvent } from 'react'
import type { Entity } from '@/core/db'
import { useEntityMutations, type EntityConfig } from '@/core/createEntityModule'
import { DatePicker } from '@/shared/ui/DatePicker'
import { Icon } from '@/shared/ui/Icon'

interface Props {
  /** Child entity (subtasks, milestones). Needs `title` and `done` fields and a toggleField of `done`. */
  cfg: EntityConfig
  /** Field on the child that points at the parent, for example taskId. */
  parentField: string
  parent: Entity
  items: Entity[]
  /** Singular word used in labels, for example "subtask". */
  noun: string
  /** Optional date field on the child (for example dueDate) shown and editable when adding. */
  dateField?: string
}

/** One checklist for every parent/child pair: add, tick off, rename and delete. Edits and deletes confirm through the entity engine. */
export function ChildChecklist({ cfg, parentField, parent, items, noun, dateField }: Props) {
  const m = useEntityMutations(cfg)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null)
  const done = items.filter((i) => i.done).length
  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    await m.create({ [parentField]: parent.id, title, done: false, ...(dateField && date ? { [dateField]: date } : {}) })
    setTitle('')
    setDate('')
  }
  return (
    <div className="subtasks">
      {items.length > 0 && (
        <div className="progress">
          <progress max={items.length} value={done} aria-label={`${noun} progress`} />
          <small>
            {done} of {items.length} done
          </small>
        </div>
      )}
      {items.map((s) => (
        <div className="sub" key={s.id}>
          <input
            type="checkbox"
            aria-label={`Mark ${String(s.title)} done`}
            checked={Boolean(s.done)}
            onChange={(e) => void m.quickSet(s, e.target.checked)}
          />
          {editing?.id === s.id ? (
            <form
              className="grow"
              onSubmit={async (e) => {
                e.preventDefault()
                if (await m.update(s, { [parentField]: parent.id, title: editing.text, done: s.done })) setEditing(null)
              }}
            >
              <input
                className="search"
                autoFocus
                aria-label={`${noun} title`}
                value={editing.text}
                onChange={(e) => setEditing({ id: s.id, text: e.target.value })}
              />
            </form>
          ) : (
            <span className="grow" style={{ textDecoration: s.done ? 'line-through' : 'none' }}>
              {String(s.title)}
              {dateField && !!s[dateField] && <small> · {String(s[dateField])}</small>}
            </span>
          )}
          <button
            type="button"
            className="btn sm edit icon-only"
            aria-label={`Edit ${noun}`}
            title="Edit"
            onClick={() => setEditing({ id: s.id, text: String(s.title) })}
          >
            <Icon name="edit" size={14} />
          </button>
          <button
            type="button"
            className="btn sm cancel icon-only"
            aria-label={`Delete ${noun}`}
            title="Delete"
            onClick={() => void m.remove(s)}
          >
            <Icon name="trash" size={14} />
          </button>
        </div>
      ))}
      <form className="sub" onSubmit={add}>
        <input
          className="search"
          aria-label={`Add a ${noun} to ${String(parent.title)}`}
          placeholder={`Add a ${noun}`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        {dateField && (
          <DatePicker
            variant="pill"
            ariaLabel={`${noun} date`}
            placeholder="Date"
            value={date}
            onChange={setDate}
          />
        )}
        <button type="submit" className="btn create sm icon-only" aria-label={`Add ${noun}`} title={`Add ${noun}`}>
          <Icon name="plus" size={16} strokeWidth={2.5} />
        </button>
      </form>
    </div>
  )
}
