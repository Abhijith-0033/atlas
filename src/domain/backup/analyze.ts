import { z } from 'zod'
import { ENTITIES } from '../entities'

export const MAX_BACKUP_RECORDS = 100_000
const backupSchema = z.object({
  app: z.literal('atlas'),
  exportedAt: z.string().optional(),
  version: z.number().optional(),
  tables: z.record(z.array(z.unknown())),
})
const baseSchema = z.object({
  id: z.string().min(1).max(100),
  version: z.number().int().min(1),
  createdAt: z.number(),
  updatedAt: z.number(),
  deletedAt: z.number().nullable(),
})

export type BackupRecord = { id: string } & Record<string, unknown>
export interface TableAnalysis {
  key: string
  add: BackupRecord[]
  present: number
  invalid: number
}
export interface Analysis {
  ok: boolean
  problems: string[]
  tables: TableAnalysis[]
  totalAdd: number
}
/** Ids already on this device, per table. */
export type LocalIndex = Record<string, Set<string>>

/**
 * Checks a backup file without touching any data. Each record must pass the same schema the app uses and is rebuilt from its
 * known fields only. Records whose id already exists here are never overwritten; the restore only adds what is missing.
 */
export function analyzeBackup(raw: unknown, local: LocalIndex): Analysis {
  const parsed = backupSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, problems: ['This is not an Atlas backup file.'], tables: [], totalAdd: 0 }
  const file = parsed.data.tables
  const problems: string[] = []
  if (Object.values(file).reduce((n, rows) => n + rows.length, 0) > MAX_BACKUP_RECORDS)
    return {
      ok: false,
      problems: [`This backup has more than ${MAX_BACKUP_RECORDS.toLocaleString()} records, which is more than can be restored at once.`],
      tables: [],
      totalAdd: 0,
    }

  // Private notes only make sense with the vault they were encrypted for.
  const localVault = local.vault ?? new Set<string>()
  const fileVault = new Set((file.vault ?? []).map((r) => (r as { id?: string }).id).filter((x): x is string => typeof x === 'string'))
  const sameVault = localVault.size === 0 || [...fileVault].some((id) => localVault.has(id))
  const skip = new Set<string>()
  if (!sameVault) {
    skip.add('vault')
    skip.add('vaultNotes')
    problems.push('Private notes in this backup belong to a different vault than the one on this device, so they were skipped.')
  }
  if (localVault.size === 0 && fileVault.size === 0 && (file.vaultNotes?.length ?? 0) > 0) {
    skip.add('vaultNotes')
    problems.push('The backup has private notes but not the vault that unlocks them, so they were skipped.')
  }

  const tables: TableAnalysis[] = []
  for (const [key, rows] of Object.entries(file)) {
    const cfg = ENTITIES[key]
    if (!cfg) {
      if (key !== 'settings') problems.push(`Skipped an unknown table: ${key}.`)
      continue
    }
    if (skip.has(key)) continue
    const seen = new Set(local[key] ?? [])
    const t: TableAnalysis = { key, add: [], present: 0, invalid: 0 }
    for (const row of rows) {
      const base = baseSchema.safeParse(row)
      const body = cfg.schema.safeParse(row)
      if (!base.success || !body.success) {
        t.invalid++
        continue
      }
      if (seen.has(base.data.id)) {
        t.present++
        continue
      }
      seen.add(base.data.id)
      t.add.push({ ...body.data, ...base.data })
    }
    if (rows.length > 0) tables.push(t)
  }
  if (tables.some((t) => t.invalid > 0)) problems.push('Some records were not valid and will not be restored.')
  return { ok: true, problems, tables, totalAdd: tables.reduce((n, t) => n + t.add.length, 0) }
}
