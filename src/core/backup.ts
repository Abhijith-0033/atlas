import { db } from '@/core/db'
import { ENTITIES } from '@/domain/entities'
import type { Analysis, LocalIndex } from '@/domain/backup/analyze'
import { downloadText } from '@/shared/lib/csv'

/** Full JSON backup of everything stored on this device, including private notes as ciphertext only. Images are not included. */
export async function exportAllData(): Promise<void> {
  const tables: Record<string, unknown[]> = {}
  for (const t of db.tables) if (!['attachments', 'outbox', 'meta'].includes(t.name)) tables[t.name] = await t.toArray()
  downloadText(
    `atlas-backup-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify({ app: 'atlas', version: 1, exportedAt: new Date().toISOString(), tables }, null, 2),
    'application/json',
  )
}

export async function localIndex(): Promise<LocalIndex> {
  const out: LocalIndex = {}
  for (const key of Object.keys(ENTITIES)) out[key] = new Set((await db.table(key).toCollection().primaryKeys()) as string[])
  return out
}

/** Adds the analysed records in one transaction and queues them for sync, so a restore is all or nothing. */
export async function applyBackup(a: Analysis): Promise<number> {
  const now = Date.now()
  await db.transaction('rw', db.tables, async () => {
    for (const t of a.tables) {
      await db.table(t.key).bulkAdd(t.add)
      await db.outbox.bulkAdd(
        t.add.map((r) => ({ id: crypto.randomUUID(), entity: t.key, recordId: r.id, op: 'create' as const, payload: r, createdAt: now })),
      )
    }
  })
  return a.totalAdd
}

/** Removes everything stored in this browser. A signed-in account keeps its copy on the server and refills on the next sync. */
export const eraseLocalData = () => Promise.all(db.tables.map((t) => t.clear()))
