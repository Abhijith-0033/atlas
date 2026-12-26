import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Entity, type OutboxOp } from '@/core/db'
import { supabase } from '@/core/adapters/supabase'
import type { EntityKey } from '@/core/createEntityModule'

export interface Remote {
  data: Entity
  version: number
  deletedAt: number | null
}
export interface FieldDiff {
  field: string
  mine: string
  theirs: string
}

/** One entry per record that has changes the server refused because someone else changed it first. */
export function useConflicts(): { recordId: string; entity: EntityKey }[] {
  const ops = useLiveQuery(() => db.outbox.filter((o: OutboxOp) => !!o.conflict).toArray(), []) ?? []
  return [...new Map(ops.map((o) => [o.recordId, { recordId: o.recordId, entity: o.entity as EntityKey }])).values()]
}

export async function fetchRemote(id: string): Promise<Remote | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('records').select('data,version,deleted_at').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return data
    ? { data: data.data as Entity, version: Number(data.version), deletedAt: data.deleted_at === null ? null : Number(data.deleted_at) }
    : null
}

const SKIP = new Set(['id', 'version', 'createdAt', 'updatedAt'])
const show = (field: string, v: unknown) => {
  if (field === 'deletedAt') return v ? 'In Trash' : 'Not deleted'
  if (v === undefined || v === null || v === '') return '(empty)'
  const s = typeof v === 'string' ? v : JSON.stringify(v)
  return s.length > 80 ? `${s.slice(0, 80)}…` : s
}

/** Differences worth showing. Encrypted fields are never displayed, only flagged as changed. */
export function diffFields(mine: Record<string, unknown>, theirs: Record<string, unknown> | null, masked: string[] = []): FieldDiff[] {
  const keys = new Set([...Object.keys(mine), ...Object.keys(theirs ?? {})])
  return [...keys]
    .filter((k) => !SKIP.has(k) && JSON.stringify(mine[k] ?? null) !== JSON.stringify(theirs?.[k] ?? null))
    .map((k) => ({
      field: k,
      mine: masked.includes(k) ? '(encrypted)' : show(k, mine[k]),
      theirs: masked.includes(k) ? '(encrypted)' : show(k, theirs?.[k]),
    }))
}

const clearOps = (recordId: string) => db.outbox.filter((o) => o.recordId === recordId).delete()

/** Resubmit this device's current copy on top of the server's version. The other device's change is overwritten. */
export async function keepMine(recordId: string, entity: EntityKey): Promise<void> {
  const remote = await fetchRemote(recordId)
  const table = db.table<Entity, string>(entity)
  const local = await table.get(recordId)
  if (!local) return
  const next: Entity = { ...local, version: Math.max(local.version, (remote?.version ?? 0) + 1), updatedAt: Date.now() }
  await db.transaction('rw', [table, db.outbox], async () => {
    await table.put(next)
    await clearOps(recordId)
    await db.outbox.add({ id: crypto.randomUUID(), entity, recordId, op: 'update', payload: next, createdAt: Date.now() })
  })
}

/** Drop this device's pending changes and take the server's copy (or remove the record if it was permanently deleted there). */
export async function takeServerVersion(recordId: string, entity: EntityKey): Promise<void> {
  const remote = await fetchRemote(recordId)
  const table = db.table<Entity, string>(entity)
  await db.transaction('rw', [table, db.outbox], async () => {
    if (remote) await table.put({ ...remote.data, id: recordId, version: remote.version, deletedAt: remote.deletedAt })
    else await table.delete(recordId)
    await clearOps(recordId)
  })
}
