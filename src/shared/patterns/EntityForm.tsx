import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react'
import { useRecords } from '@/core/queries'
import type { EntityConfig, FieldDef } from '@/core/createEntityModule'
import type { Entity } from '@/core/db'
import { plainTextToDoc } from '@/domain/notes/richtext'
import { AppSelect } from '@/shared/ui/AppSelect'
import { AppMultiSelect } from '@/shared/ui/AppMultiSelect'
import { DatePicker } from '@/shared/ui/DatePicker'
import { TimePicker } from '@/shared/ui/TimePicker'

const RichTextEditor = lazy(() => import('./RichTextEditor')) // loaded only when a rich-text field is shown

/** Picks another record. Excludes the record being edited and its descendants so folders cannot form loops. */
function RelationSelect({
  f,
  value,
  onChange,
  selfKey,
  selfId,
}: {
  f: FieldDef
  value: unknown
  onChange: (v: unknown) => void
  selfKey: string
  selfId?: string
}) {
  const rows = useRecords(f.source!)
  const byId = new Map(rows.map((r) => [r.id, r]))
  const blocked = (r: Entity) => {
    for (let cur: Entity | undefined = r, n = 0; cur && n < 50; cur = byId.get(String(cur[f.name] ?? '')), n++)
      if (cur.id === selfId) return true
    return false
  }
  const list = f.source === selfKey && selfId ? rows.filter((r) => !blocked(r)) : rows
  return (
    <AppSelect
      id={`f-${f.name}`}
      value={String(value ?? '')}
      ariaLabel={f.label}
      options={[
        { value: '', label: 'None' },
        ...list.map((r) => ({ value: r.id, label: String(r[f.labelField ?? 'title']) })),
      ]}
      onChange={(v) => onChange(v || undefined)}
    />
  )
}

/** Searchable multi-select dropdown for linking several records (for example tasks or habits to a goal). */
function MultiRelation({ f, value, onChange }: { f: FieldDef; value: unknown; onChange: (v: unknown) => void }) {
  const rows = useRecords(f.source!)
  const picked = Array.isArray(value) ? (value as string[]) : []
  return (
    <AppMultiSelect
      id={`f-${f.name}`}
      ariaLabel={f.label}
      title={f.label}
      placeholder={`Select ${f.label.toLowerCase()}…`}
      values={picked}
      options={rows.map((r) => ({
        value: r.id,
        label: String(r[f.labelField ?? 'title']),
        subtitle: typeof r.status === 'string' ? r.status.replace('_', ' ') : undefined,
      }))}
      onChange={onChange}
    />
  )
}

function Control({
  f,
  value,
  onChange,
  selfKey,
  selfId,
}: {
  f: FieldDef
  value: unknown
  onChange: (v: unknown) => void
  selfKey: string
  selfId?: string
}) {
  const id = `f-${f.name}`
  if (f.type === 'richtext')
    return (
      <Suspense fallback={<p className="note">Loading editor…</p>}>
        <RichTextEditor id={id} label={f.label} value={String(value ?? '')} onChange={onChange} />
      </Suspense>
    )
  if (f.type === 'multirelation') return <MultiRelation f={f} value={value} onChange={onChange} />
  if (f.type === 'relation') return <RelationSelect f={f} value={value} onChange={onChange} selfKey={selfKey} selfId={selfId} />
  if (f.type === 'textarea') return <textarea id={id} rows={4} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
  if (f.type === 'select')
    return (
      <AppSelect
        id={id}
        value={String(value ?? '')}
        ariaLabel={f.label}
        options={f.options ?? []}
        onChange={onChange}
      />
    )
  if (f.type === 'checkbox') return <input id={id} type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
  if (f.type === 'number')
    return (
      <input
        id={id}
        type="number"
        min={1}
        placeholder={f.name === 'repeatEvery' ? '1' : undefined}
        value={typeof value === 'number' && Number.isFinite(value) ? String(value) : ''}
        onChange={(e) => {
          if (e.target.value === '') {
            onChange(undefined)
            return
          }
          const n = Number(e.target.value)
          onChange(Number.isFinite(n) ? n : undefined)
        }}
      />
    )
  if (f.type === 'date')
    return <DatePicker id={id} value={String(value ?? '')} ariaLabel={f.label} onChange={onChange} />
  if (f.type === 'time')
    return <TimePicker id={id} value={String(value ?? '')} ariaLabel={f.label} onChange={onChange} />
  return <input id={id} type="text" value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
}

/** Generated from an EntityConfig. Validates with the same Zod schema the repository uses. */
export function EntityForm({
  cfg,
  initial,
  defaults,
  onSubmit,
  onCancel,
  onDirtyChange,
}: {
  cfg: EntityConfig
  initial?: Entity
  defaults?: Record<string, unknown>
  onSubmit: (v: Record<string, unknown>) => Promise<boolean>
  onCancel: () => void
  onDirtyChange?: (dirty: boolean) => void
}) {
  const [initialSnapshot] = useState<Record<string, unknown>>(() =>
    Object.fromEntries(
      cfg.fields.map((f) => [
        f.name,
        initial?.[f.name] ??
          (f.type === 'richtext' && f.fallbackField && initial
            ? JSON.stringify(plainTextToDoc(String(initial[f.fallbackField] ?? '')))
            : undefined) ??
          defaults?.[f.name] ??
          (f.type === 'select'
            ? f.options?.[0]?.value
            : f.type === 'checkbox'
              ? false
              : f.type === 'multirelation'
                ? []
                : f.type === 'number' || f.type === 'relation'
                  ? undefined
                  : ''),
      ]),
    ),
  )
  const [values, setValues] = useState<Record<string, unknown>>(initialSnapshot)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const isDirty = cfg.fields.some((f) => {
    const a = initialSnapshot[f.name]
    const b = values[f.name]
    const norm = (v: unknown) => (v === undefined || v === null || v === '' ? '' : Array.isArray(v) ? JSON.stringify([...v].sort()) : String(v))
    return norm(a) !== norm(b)
  })
  useEffect(() => {
    onDirtyChange?.(isDirty)
  }, [isDirty, onDirtyChange])
  const visibleFields = cfg.fields.filter((f) => !f.showWhen || f.showWhen(values))
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    // Preserve hidden metadata keys from initial/defaults (e.g. taskId on subtasks), normalize optional number/relation fields, and clear hidden conditional fields.
    const cleaned: Record<string, unknown> = { ...(defaults ?? {}), ...(initial ?? {}), ...values }
    for (const f of cfg.fields) {
      if (f.showWhen && !f.showWhen(values)) {
        cleaned[f.name] = undefined
        continue
      }
      if (f.type === 'number' && (cleaned[f.name] === '' || cleaned[f.name] === null)) {
        cleaned[f.name] = undefined
      }
      if (f.type === 'relation' && cleaned[f.name] === '') {
        cleaned[f.name] = undefined
      }
    }
    const r = cfg.schema.safeParse(cleaned)
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])))
      return
    }
    setErrors({})
    await onSubmit(r.data)
  }
  return (
    <form onSubmit={submit} noValidate>
      <h2 id="sheet-title">{initial ? `Edit ${cfg.singular}` : `New ${cfg.singular}`}</h2>
      {visibleFields.map((f) => (
        <div className="field" key={f.name}>
          <label id={`l-${f.name}`} htmlFor={`f-${f.name}`}>
            {f.label}
          </label>
          <Control
            f={f}
            selfKey={cfg.key}
            selfId={initial?.id}
            value={values[f.name]}
            onChange={(v) => setValues((p) => ({ ...p, [f.name]: v }))}
          />
          {errors[f.name] && (
            <span className="err" role="alert">
              {errors[f.name]}
            </span>
          )}
        </div>
      ))}
      <div className="modal-actions">
        <button type="button" className="btn cancel" onClick={onCancel}>
          Cancel
        </button>
        <button className={initial ? 'btn primary' : 'btn create'} type="submit">
          {initial ? 'Review and save' : `Add ${cfg.singular}`}
        </button>
      </div>
    </form>
  )
}
