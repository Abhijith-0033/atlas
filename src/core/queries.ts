import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Entity } from './db'
import type { EntityKey } from '@/domain/entity'

const NONE: Entity[] = [] // stable reference while loading, so effects depending on the list do not re-run

export const readRecords = (key: EntityKey, opts: { includeDeleted?: boolean } = {}): Promise<Entity[]> =>
  db
    .table<Entity, string>(key)
    .filter((r) => !!opts.includeDeleted || r.deletedAt === null)
    .toArray()

export const getRecord = (key: EntityKey, id: string): Promise<Entity | undefined> => db.table<Entity, string>(key).get(id)

/** Live list of an entity's non-deleted records. */
export const useRecords = (key: EntityKey): Entity[] => useLiveQuery(() => readRecords(key), [key]) ?? NONE

/** Several entities in one live query; undefined until loaded (lets screens avoid flashing empty states). */
export function useRecordSets<K extends EntityKey>(keys: readonly K[]): Record<K, Entity[]> | undefined {
  return useLiveQuery(
    async () => Object.fromEntries(await Promise.all(keys.map(async (k) => [k, await readRecords(k)] as const))) as Record<K, Entity[]>,
    [keys.join()],
  )
}
