import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Attachment } from '@/core/db'
import { cleanName, validateAttachment, type AttachmentMeta } from '@/domain/notes/attachmentRules'

/** Supplied for private notes: the file is encrypted on this device and its name and type are hidden before anything is stored or uploaded. */
export interface Sealer {
  encryptBytes: (data: ArrayBuffer) => Promise<Uint8Array<ArrayBuffer>>
  encryptMeta: (meta: AttachmentMeta) => Promise<string>
}

export async function addAttachment(noteId: string, file: File, maxBytes?: number, seal?: Sealer): Promise<void> {
  const problem = validateAttachment(file, maxBytes) // always checks the real file, before sealing
  if (problem) throw new Error(problem)
  const now = Date.now()
  const base = { id: crypto.randomUUID(), noteId, createdAt: now, updatedAt: now, syncState: 'pending' as const }
  if (seal) {
    const cipher = new Blob([await seal.encryptBytes(await file.arrayBuffer())], { type: 'application/octet-stream' })
    await db.attachments.add({
      ...base,
      name: 'Encrypted file',
      type: 'application/octet-stream',
      size: cipher.size,
      blob: cipher,
      encrypted: true,
      encMeta: await seal.encryptMeta({ name: file.name, type: file.type, size: file.size }),
    })
    return
  }
  await db.attachments.add({ ...base, name: file.name, type: file.type, size: file.size, blob: file })
}

export async function updateEncMeta(id: string, encMeta: string): Promise<void> {
  await db.attachments.update(id, { encMeta, updatedAt: Date.now(), syncState: 'pending' })
}

export async function renameAttachment(id: string, name: string): Promise<void> {
  const clean = cleanName(name)
  if (!clean) throw new Error('Name cannot be empty.')
  await db.attachments.update(id, { name: clean, updatedAt: Date.now(), syncState: 'pending' })
}

/** Never-uploaded files are simply dropped. Uploaded ones are marked deleted so the sync loop can remove the server copy. */
export async function removeAttachment(id: string): Promise<void> {
  const a = await db.attachments.get(id)
  if (!a) return
  if (!a.remotePath) await db.attachments.delete(id)
  else await db.attachments.update(id, { deletedAt: Date.now(), updatedAt: Date.now(), syncState: 'pending' })
}

const NONE: Attachment[] = []
export const useAttachments = (noteId: string): Attachment[] =>
  useLiveQuery(
    () =>
      db.attachments
        .where('noteId')
        .equals(noteId)
        .filter((a) => !a.deletedAt)
        .toArray(),
    [noteId],
  ) ?? NONE

/** Counts files waiting to reach the server. Used by the sync badge and the sign-out warning. */
export const countPendingMedia = () => db.attachments.where('syncState').equals('pending').count()

/** Handles files whose note was permanently deleted. Notes in Trash keep theirs so Restore is lossless. */
export async function purgeOrphanAttachments(): Promise<void> {
  const ids = new Set([...(await db.notes.toCollection().primaryKeys()), ...(await db.vaultNotes.toCollection().primaryKeys())]) // private-note files belong to vault notes
  for (const a of await db.attachments.filter((x) => !ids.has(x.noteId) && !x.deletedAt).toArray()) await removeAttachment(a.id)
}
