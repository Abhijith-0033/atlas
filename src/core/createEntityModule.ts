import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Entity, type OutboxOp } from './db'
import { useConfirm } from '@/shared/ui/ConfirmDialog'
import type { EntityConfig, EntityKey } from '@/domain/entity'

export type { EntityConfig, EntityKey, FieldDef, FieldType } from '@/domain/entity'
export { defineEntity } from '@/domain/entity'

const withDerived = (cfg: EntityConfig, input: unknown, existing?: Entity): Record<string, unknown> => ({
  ...(input as Record<string, unknown>),
  ...(cfg.derive?.(input as Record<string, unknown>, existing, Date.now()) ?? {}),
})

export function useEntityList(cfg: EntityConfig, trash: boolean, query: string) {
  return (
    useLiveQuery(async () => {
      const all = await db.table<Entity, string>(cfg.key).orderBy('updatedAt').reverse().toArray()
      const q = query.trim().toLowerCase()
      return all.filter(
        (r) =>
          (r.deletedAt !== null) === trash &&
          (!q ||
            JSON.stringify(cfg.searchFields ? cfg.searchFields.map((f) => r[f]) : Object.values(r))
              .toLowerCase()
              .includes(q)),
      )
    }, [cfg.key, trash, query]) ?? []
  )
}

/** All writes happen here: one transaction per change, outbox entries included. Edit/delete/restore/purge confirm first. */
export function useEntityMutations(cfg: EntityConfig) {
  const confirm = useConfirm()
  const table = db.table<Entity, string>(cfg.key)
  const children = cfg.children ?? []
  const scope = () => [table, db.outbox, ...children.map((c) => db.table(c.key))]
  const nameOf = (r: Entity) => String(r[cfg.titleField] ?? '')
  const stamp = (r: Entity, patch: Partial<Entity>): Entity => ({ ...r, ...patch, version: r.version + 1, updatedAt: Date.now() })
  const put = async (entity: EntityKey, op: OutboxOp['op'], rec: Entity) => {
    await db.table<Entity, string>(entity).put(rec)
    await db.outbox.add({ id: crypto.randomUUID(), entity, recordId: rec.id, op, payload: rec, createdAt: Date.now() })
  }
  const kidsOf = (c: { key: EntityKey; foreignKey: string }, rec: Entity) =>
    db
      .table<Entity, string>(c.key)
      .filter((x) => x[c.foreignKey] === rec.id)
      .toArray()

  const createRecord = async (input: unknown) => {
    const data = cfg.schema.parse(withDerived(cfg, input)),
      now = Date.now()
    const rec: Entity = { ...data, id: crypto.randomUUID(), version: 1, createdAt: now, updatedAt: now, deletedAt: null }
    await db.transaction('rw', scope(), () => put(cfg.key, 'create', rec))
    return rec
  }
  const create = async (input: unknown) => {
    await createRecord(input)
    return true
  }

  const update = async (rec: Entity, input: unknown) => {
    const input2 = withDerived(cfg, input, rec)
    const data = cfg.schema.parse(input2)
    if (cfg.confirm?.edit !== false && !(await confirm({ intent: 'edit', entity: cfg.singular, name: nameOf(rec) }))) return false
    // Apply only the fields the caller supplied, so defaults for fields outside the form never overwrite stored values.
    const patch = Object.fromEntries(Object.entries(data).filter(([k]) => k in input2))
    await db.transaction('rw', scope(), () => put(cfg.key, 'update', stamp(rec, patch)))
    return true
  }

  /** Flips only `toggleField`, never asks, and is meant to be paired with an Undo toast. */
  const quickSet = async (rec: Entity, value: unknown, which?: string) => {
    const allowed = [cfg.toggleField ?? []].flat()
    const field = which ?? allowed[0]
    if (!field || !allowed.includes(field)) throw new Error(`${cfg.key} cannot toggle ${String(field)}`)
    const flipped = { ...rec, [field]: value }
    const next = stamp(rec, { [field]: value, ...(cfg.derive?.(flipped, rec, Date.now()) ?? {}) })
    cfg.schema.parse(next)
    await db.transaction('rw', scope(), () => put(cfg.key, 'update', next))
  }

  const softDelete = (rec: Entity) =>
    db.transaction('rw', scope(), async () => {
      const now = Date.now()
      await put(cfg.key, 'delete', stamp(rec, { deletedAt: now }))
      for (const c of children)
        for (const r of await kidsOf(c, rec)) if (r.deletedAt === null) await put(c.key, 'delete', stamp(r, { deletedAt: now }))
    })
  const remove = async (rec: Entity) => {
    if (cfg.confirm?.delete !== false && !(await confirm({ intent: 'delete', entity: cfg.singular, name: nameOf(rec) }))) return false
    await softDelete(rec)
    return true
  }
  /** Only for undoing a record this same action just created (e.g. the next occurrence of a recurring task). */
  const discardCreated = (rec: Entity) => softDelete(rec)

  const restore = async (rec: Entity) => {
    if (cfg.confirm?.delete !== false && !(await confirm({ intent: 'restore', entity: cfg.singular, name: nameOf(rec) }))) return false
    await db.transaction('rw', scope(), async () => {
      await put(cfg.key, 'restore', stamp(rec, { deletedAt: null }))
      for (const c of children)
        for (const r of await kidsOf(c, rec))
          if (r.deletedAt !== null && r.deletedAt === rec.deletedAt) await put(c.key, 'restore', stamp(r, { deletedAt: null }))
    })
    return true
  }
  const purge = async (rec: Entity) => {
    if (!(await confirm({ intent: 'permanentDelete', entity: cfg.singular, name: nameOf(rec) }))) return false
    await db.transaction('rw', scope(), async () => {
      for (const c of children)
        for (const r of await kidsOf(c, rec)) {
          await db.table(c.key).delete(r.id)
          await db.outbox.add({ id: crypto.randomUUID(), entity: c.key, recordId: r.id, op: 'purge', payload: {}, createdAt: Date.now() })
        }
      await table.delete(rec.id)
      await db.outbox.add({ id: crypto.randomUUID(), entity: cfg.key, recordId: rec.id, op: 'purge', payload: {}, createdAt: Date.now() })
    })
    return true
  }
  const bulkRemove = async (recs: Entity[]) => {
    if (!recs.length || !(await confirm({ intent: 'bulk', entity: cfg.plural.toLowerCase(), count: recs.length }))) return false
    for (const r of recs) await softDelete(r)
    return true
  }
  /** One confirmation for a change applied to many records (for example renaming a folder). Each record is validated and saved in one transaction. */
  const bulkUpdate = async (items: { rec: Entity; input: unknown }[], what: string) => {
    if (!items.length || !(await confirm({ intent: 'bulkEdit', entity: cfg.plural.toLowerCase(), count: items.length, name: what })))
      return false
    await db.transaction('rw', scope(), async () => {
      for (const { rec, input } of items) {
        const merged = withDerived(cfg, input, rec)
        const data = cfg.schema.parse(merged)
        await put(cfg.key, 'update', stamp(rec, Object.fromEntries(Object.entries(data).filter(([k]) => k in merged))))
      }
    })
    return true
  }
  return { bulkUpdate, bulkRemove, create, createRecord, update, quickSet, remove, discardCreated, restore, purge }
}
