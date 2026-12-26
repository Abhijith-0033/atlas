import Dexie, { type Table } from 'dexie'

export interface BaseRecord {
  id: string
  version: number
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}
export type Entity = BaseRecord & Record<string, unknown>
/** A file attached to a note. `blob` is missing when the file exists only on the server and has not been downloaded yet. */
export interface Attachment {
  id: string
  noteId: string
  name: string
  type: string
  size: number
  blob?: Blob
  createdAt: number
  updatedAt: number
  deletedAt?: number | null
  /** pending: needs upload, rename or removal on the server. synced: matches the server. remote: server copy not downloaded. */
  syncState: 'pending' | 'synced' | 'remote'
  remotePath?: string
  /** Private-note files: `blob` holds ciphertext, and name and type live encrypted in `encMeta`. */
  encrypted?: boolean
  encMeta?: string
}
export interface OutboxOp {
  id: string
  entity: string
  recordId: string
  op: 'create' | 'update' | 'delete' | 'restore' | 'purge'
  payload: unknown
  createdAt: number
  conflict?: boolean
}

class AppDb extends Dexie {
  tasks!: Table<Entity, string>
  notes!: Table<Entity, string>
  habits!: Table<Entity, string>
  outbox!: Table<OutboxOp, string>
  checkins!: Table<Entity, string>
  subtasks!: Table<Entity, string>
  notifications!: Table<Entity, string>
  settings!: Table<{ key: string; value: unknown }, string>
  folders!: Table<Entity, string>
  attachments!: Table<Attachment, string>
  vault!: Table<Entity, string>
  vaultNotes!: Table<Entity, string>
  focusSessions!: Table<Entity, string>
  goals!: Table<Entity, string>
  milestones!: Table<Entity, string>
  journalEntries!: Table<Entity, string>
  journalGoals!: Table<Entity, string>
  journalGoalLogs!: Table<Entity, string>
  meta!: Table<{ key: string; value: number }, string>
  constructor() {
    super('atlas')
    const idx = 'id,updatedAt,deletedAt'
    this.version(1).stores({ tasks: idx, notes: idx, habits: idx, outbox: 'id,createdAt' })
    this.version(2).stores({ meta: 'key' })
    this.version(7).stores({ vault: 'id,updatedAt,deletedAt', vaultNotes: 'id,updatedAt,deletedAt' })
    this.version(6).stores({ folders: 'id,updatedAt,deletedAt,parentId', attachments: 'id,noteId' })
    this.version(11).stores({
      journalEntries: 'id,updatedAt,deletedAt,date',
      journalGoals: 'id,updatedAt,deletedAt,month',
      journalGoalLogs: 'id,updatedAt,deletedAt,goalId,date',
    })
    this.version(10).stores({ goals: 'id,updatedAt,deletedAt', milestones: 'id,updatedAt,deletedAt,goalId' })
    this.version(9).stores({ focusSessions: 'id,updatedAt,deletedAt' })
    this.version(8)
      .stores({ attachments: 'id,noteId,syncState' })
      .upgrade((tx) =>
        tx
          .table('attachments')
          .toCollection()
          .modify((a) => {
            a.syncState = 'pending'
            a.updatedAt = a.createdAt
          }),
      )
    this.version(5).stores({ notifications: 'id,updatedAt,deletedAt,key', settings: 'key' })
    this.version(4).stores({ subtasks: 'id,updatedAt,deletedAt,taskId' })
    this.version(3).stores({ checkins: 'id,updatedAt,deletedAt,habitId,date' })
  }
}
export const db = new AppDb()
