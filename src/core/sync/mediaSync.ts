import { db, type Attachment } from '@/core/db'
import { supabase } from '@/core/adapters/supabase'
import { baseType, remotePathFor } from '@/domain/notes/attachmentRules'

const BUCKET = 'attachments'
interface MetaRow {
  id: string
  note_id: string
  name: string
  type: string
  size: number
  remote_path: string
  updated_at: number
  deleted_at: number | null
  enc_meta: string | null
}

const fail = (e: { message: string } | null) => {
  if (e) throw new Error(e.message)
}

async function uploadAndRecord(a: Attachment, userId: string): Promise<void> {
  if (!supabase) return
  const path = a.remotePath ?? remotePathFor(userId, a.id)
  if (!a.remotePath) {
    if (!a.blob) return
    fail((await supabase.storage.from(BUCKET).upload(path, a.blob, { contentType: baseType(a.type), upsert: true })).error)
  }
  fail(
    (
      await supabase.from('attachment_meta').upsert(
        {
          id: a.id,
          note_id: a.noteId,
          name: a.name,
          type: a.type,
          size: a.size,
          remote_path: path,
          enc_meta: a.encMeta ?? null,
          updated_at: a.updatedAt,
          deleted_at: null,
        },
        { onConflict: 'id' },
      )
    ).error,
  )
  await db.attachments.update(a.id, { remotePath: path, syncState: 'synced' })
}

async function removeRemote(a: Attachment): Promise<void> {
  if (!supabase || !a.remotePath) return
  fail((await supabase.storage.from(BUCKET).remove([a.remotePath])).error)
  fail(
    (
      await supabase
        .from('attachment_meta')
        .update({ deleted_at: a.deletedAt ?? Date.now(), updated_at: Date.now() })
        .eq('id', a.id)
    ).error,
  ) // a tombstone, so other devices learn of it
  await db.attachments.delete(a.id)
}

async function pushMedia(userId: string): Promise<void> {
  for (const a of await db.attachments.where('syncState').equals('pending').toArray()) {
    if (a.deletedAt) await removeRemote(a)
    else await uploadAndRecord(a, userId)
  }
}

async function pullMedia(): Promise<void> {
  if (!supabase) return
  let cursor = (await db.meta.get('mediaCursor'))?.value ?? 0
  const { data, error } = await supabase.from('attachment_meta').select('*').gt('updated_at', cursor).order('updated_at').limit(500)
  fail(error)
  for (const m of (data ?? []) as MetaRow[]) {
    cursor = Math.max(cursor, Number(m.updated_at))
    const local = await db.attachments.get(m.id)
    if (m.deleted_at) {
      if (local && local.syncState !== 'pending') await db.attachments.delete(m.id)
      continue
    }
    if (!local)
      await db.attachments.add({
        id: m.id,
        noteId: m.note_id,
        name: m.name,
        type: m.type,
        size: Number(m.size),
        createdAt: Number(m.updated_at),
        updatedAt: Number(m.updated_at),
        syncState: 'remote',
        remotePath: m.remote_path,
        encrypted: !!m.enc_meta,
        encMeta: m.enc_meta ?? undefined,
      })
    else if (local.syncState !== 'pending' && local.updatedAt < Number(m.updated_at))
      await db.attachments.update(m.id, { name: m.name, updatedAt: Number(m.updated_at), encMeta: m.enc_meta ?? undefined })
  }
  await db.meta.put({ key: 'mediaCursor', value: cursor })
}

/** Uploads new and renamed files, removes deleted ones, then learns about files added on other devices (metadata only; bytes download on demand). */
export async function syncAttachments(): Promise<void> {
  if (!supabase) return
  const userId = (await supabase.auth.getSession()).data.session?.user.id
  if (!userId) return
  await pushMedia(userId)
  await pullMedia()
}

/** Fetches the file bytes for an attachment that exists only on the server. */
export async function downloadAttachment(id: string): Promise<void> {
  const a = await db.attachments.get(id)
  if (!supabase || !a?.remotePath) throw new Error('This file is not available.')
  const { data, error } = await supabase.storage.from(BUCKET).download(a.remotePath)
  if (error || !data) throw new Error('Could not download the file. Check your connection and try again.')
  await db.attachments.update(id, { blob: data, syncState: 'synced' })
}
