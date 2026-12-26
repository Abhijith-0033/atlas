import { z } from 'zod'
import { APP_DEFAULTS } from '@/core/config/defaults'

export type AttachmentKind = 'image' | 'audio' | 'video' | 'file'

/** MIME type without parameters: "audio/webm;codecs=opus" -> "audio/webm". */
export const baseType = (type: string) => (type.split(';')[0] ?? '').trim().toLowerCase()

export function kindOf(type: string): AttachmentKind {
  const t = baseType(type)
  return t.startsWith('image/') ? 'image' : t.startsWith('audio/') ? 'audio' : t.startsWith('video/') ? 'video' : 'file'
}

/** Returns a user-facing problem, or null when the file is acceptable. SVG and executables are excluded on purpose. */
export function validateAttachment(
  file: { type: string; size: number },
  maxAttachmentBytes: number = APP_DEFAULTS.notes.maxAttachmentBytes,
): string | null {
  if (!APP_DEFAULTS.notes.allowedTypes.includes(baseType(file.type))) return 'Supported files: images, audio, video, PDF and plain text.'
  if (file.size > maxAttachmentBytes) return `Files can be up to ${Math.round(maxAttachmentBytes / 1048576)} MB.`
  return null
}

export const cleanName = (name: string): string | null => {
  const n = name.trim().slice(0, 100)
  return n ? n : null
}

/** Storage path: the first folder is the owner's id, which the storage policy checks. */
export const remotePathFor = (userId: string, attachmentId: string) => `${userId}/${attachmentId}`

/** What is kept inside the encrypted metadata of a private-note file. The server only ever sees "Encrypted file". */
const metaSchema = z.object({ name: z.string().min(1).max(200), type: z.string().max(100), size: z.number().nonnegative() })
export type AttachmentMeta = z.infer<typeof metaSchema>
export const parseAttachmentMeta = (v: unknown): AttachmentMeta | null => {
  const r = metaSchema.safeParse(v)
  return r.success ? r.data : null
}
