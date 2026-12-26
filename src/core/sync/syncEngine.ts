import { db, type Entity } from '@/core/db'
import type { EntityKey } from '@/domain/entity'
import { supabase } from '@/core/adapters/supabase'

export async function pushOutbox(): Promise<{ conflicts: number; error?: string }> {
  if (!supabase) return { conflicts: 0 }
  let conflicts = 0
  for (const op of await db.outbox.orderBy('createdAt').toArray()) {
    if (op.conflict) {
      conflicts++
      continue
    }
    const { data, error } = await supabase.rpc('apply_sync_op', {
      p_op_id: op.id,
      p_entity: op.entity,
      p_record_id: op.recordId,
      p_op: op.op,
      p_payload: op.payload,
    })
    if (error) return { conflicts, error: error.message }
    if (data === 'conflict') {
      await db.outbox.update(op.id, { conflict: true })
      conflicts++
      continue
    }
    await db.outbox.delete(op.id) // 'applied' and 'duplicate' are both final
  }
  return { conflicts }
}

interface RemoteRow {
  id: string
  entity: EntityKey
  data: Entity
  version: number
  deleted_at: number | null
  seq: number
}

export async function pullChanges(): Promise<void> {
  if (!supabase) return
  let cursor = (await db.meta.get('cursor'))?.value ?? 0
  for (;;) {
    const { data, error } = await supabase
      .from('records')
      .select('id,entity,data,version,deleted_at,seq')
      .gt('seq', cursor)
      .order('seq')
      .limit(500)
    if (error) throw new Error(error.message)
    const rows = (data ?? []) as RemoteRow[]
    if (!rows.length) return
    const pending = new Set((await db.outbox.toArray()).map((o) => o.recordId))
    await db.transaction(
      'rw',
      db.tables, // every table, so a new entity can never be forgotten here,
      async () => {
        for (const r of rows) {
          cursor = Math.max(cursor, Number(r.seq))
          if (pending.has(r.id)) continue // local edits in flight win until pushed
          const table = db.table<Entity, string>(r.entity)
          const local = await table.get(r.id)
          if (!local || local.version < r.version)
            await table.put({ ...r.data, id: r.id, version: r.version, deletedAt: r.deleted_at === null ? null : Number(r.deleted_at) })
        }
        await db.meta.put({ key: 'cursor', value: cursor })
      },
    )
    if (rows.length < 500) return
  }
}
