import { useRef, useState, type ReactNode } from 'react'
import { useT } from '@/shared/hooks/useT'
import { useEntityList, useEntityMutations, type EntityConfig } from '@/core/createEntityModule'
import type { Entity } from '@/core/db'
import { Modal } from '@/shared/ui/Modal'
import { Icon } from '@/shared/ui/Icon'
import { useConfirm } from '@/shared/ui/ConfirmDialog'
import { EntityForm } from './EntityForm'

export interface EntityView {
  id: string
  label: string
  test: (r: Entity) => boolean
}
interface Props {
  cfg: EntityConfig
  /** Optional filter tabs (e.g. Today, Overdue). Trash always shows everything deleted. */
  views?: EntityView[]
  rowLead?: (r: Entity) => ReactNode
  rowDetail?: (r: Entity) => ReactNode
  toolbar?: ReactNode
  /** Formats the subtitle (for example a date) for display. */
  formatSubtitle?: (value: string) => string
  sort?: (a: Entity, b: Entity) => number
  /** Starting values for the New form (e.g. default priority from settings). */
  newDefaults?: Record<string, unknown>
  /** Replaces the default row list (board, calendar). Search, views, trash, form and confirmations stay shared. */
  renderBody?: (c: {
    rows: Entity[]
    onEdit: (r: Entity) => void
    onDelete: (r: Entity) => void
    onCreate: (defaults?: Record<string, unknown>) => void
  }) => ReactNode
}

/** One page component renders list, search, trash, create, edit, delete and restore for every entity. */
export function EntityPage({ cfg, views, rowLead, rowDetail, toolbar, renderBody, sort, newDefaults, formatSubtitle }: Props) {
  const t = useT()
  const [trash, setTrash] = useState(false)
  const [query, setQuery] = useState('')
  const [viewId, setViewId] = useState(views?.[0]?.id)
  const [editing, setEditing] = useState<Entity | 'new' | null>(null)
  const [createDefaults, setCreateDefaults] = useState<Record<string, unknown> | undefined>(undefined)
  const dirtyRef = useRef(false)
  const all = useEntityList(cfg, trash, query)
  const view = views?.find((v) => v.id === viewId)
  const filtered = trash || !view ? all : all.filter(view.test)
  const rows = sort ? [...filtered].sort(sort) : filtered
  const m = useEntityMutations(cfg)
  const confirm = useConfirm()
  const close = async () => {
    if (editing && dirtyRef.current && !(await confirm({ intent: 'discardChanges', entity: cfg.singular }))) return
    dirtyRef.current = false
    setCreateDefaults(undefined)
    setEditing(null)
  }
  const openCreate = (extra?: Record<string, unknown>) => {
    setCreateDefaults(extra ? { ...newDefaults, ...extra } : newDefaults)
    setEditing('new')
  }
  return (
    <section>
      <h1>{cfg.plural}</h1>
      <div className="bar">
        <input
          className="search"
          placeholder={t('common.search')}
          aria-label={`${t('common.search')}: ${cfg.plural}`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          type="button"
          className={trash ? 'btn icon-only' : 'btn icon-only cancel'}
          aria-pressed={trash}
          aria-label={trash ? t('common.backToList') : t('common.trash')}
          title={trash ? t('common.backToList') : t('common.trash')}
          onClick={() => setTrash(!trash)}
        >
          <Icon name={trash ? 'back' : 'trash'} size={18} />
        </button>
        {!trash && cfg.ops?.create !== false && (
          <button
            type="button"
            className="btn icon-only create"
            aria-label={`New ${cfg.singular}`}
            title={`New ${cfg.singular}`}
            onClick={() => openCreate()}
          >
            <Icon name="plus" size={20} strokeWidth={2.4} />
          </button>
        )}
        {!trash && toolbar}
      </div>
      {!trash && views && (
        <div className="tabs" role="group" aria-label="Views">
          {views.map((v) => (
            <button key={v.id} className="tab" aria-pressed={v.id === viewId} onClick={() => setViewId(v.id)}>
              {v.label}
            </button>
          ))}
        </div>
      )}
      {!trash && renderBody?.({ rows, onEdit: (r) => setEditing(r), onDelete: (r) => void m.remove(r), onCreate: openCreate })}
      {(trash || !renderBody) && rows.length === 0 && (
        <p className="empty">{trash ? 'Trash is empty.' : `Nothing here. Add a ${cfg.singular} or change the view.`}</p>
      )}
      {(trash || !renderBody) &&
        rows.map((r) => (
          <div key={r.id} className="item">
            <div className="row">
              {!trash && rowLead?.(r)}
              <div className="grow">
                <strong>{String(r[cfg.titleField])}</strong>
                {cfg.subtitleField && !!r[cfg.subtitleField] && (
                  <div>
                    <small>{(formatSubtitle ?? String)(String(r[cfg.subtitleField]))}</small>
                  </div>
                )}
              </div>
              {trash ? (
                <>
                  <button
                    type="button"
                    className="btn sm create icon-only"
                    aria-label={t('common.restore')}
                    title={t('common.restore')}
                    onClick={() => m.restore(r)}
                  >
                    <Icon name="undo" size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn sm danger icon-only"
                    aria-label={t('common.deleteForever')}
                    title={t('common.deleteForever')}
                    onClick={() => m.purge(r)}
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </>
              ) : (
                <>
                  {cfg.ops?.edit !== false && (
                    <button
                      type="button"
                      className="btn sm edit icon-only"
                      aria-label={t('common.edit')}
                      title={t('common.edit')}
                      onClick={() => setEditing(r)}
                    >
                      <Icon name="edit" size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn sm cancel icon-only"
                    aria-label={t('common.delete')}
                    title={t('common.delete')}
                    onClick={() => m.remove(r)}
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </>
              )}
            </div>
            {!trash && rowDetail?.(r)}
          </div>
        ))}
      <Modal open={editing !== null} onClose={close} labelledBy="sheet-title">
        {editing && (
          <EntityForm
            cfg={cfg}
            defaults={editing === 'new' ? (createDefaults ?? newDefaults) : undefined}
            initial={editing === 'new' ? undefined : editing}
            onCancel={close}
            onDirtyChange={(d) => {
              dirtyRef.current = d
            }}
            onSubmit={async (v) => {
              const ok = editing === 'new' ? await m.create(v) : await m.update(editing, v)
              if (ok) {
                dirtyRef.current = false
                setEditing(null)
              }
              return ok
            }}
          />
        )}
      </Modal>
    </section>
  )
}
