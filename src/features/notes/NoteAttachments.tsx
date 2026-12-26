import { useEffect, useRef, useState } from 'react'
import type { Attachment } from '@/core/db'
import { useAuth } from '@/core/auth/AuthProvider'
import { addAttachment, removeAttachment, renameAttachment, updateEncMeta, useAttachments } from '@/core/attachments'
import { useVault, type VaultApi } from '@/core/crypto/VaultProvider'
import { useAppSettings } from '@/core/settings/store'
import { downloadAttachment } from '@/core/sync/mediaSync'
import { cleanName, kindOf, parseAttachmentMeta } from '@/domain/notes/attachmentRules'
import { AudioRecorder } from '@/shared/patterns/AudioRecorder'
import { DrawingCanvas } from '@/shared/patterns/DrawingCanvas'
import { useConfirm } from '@/shared/ui/ConfirmDialog'
import { Icon } from '@/shared/ui/Icon'

function useObjectUrl(blob: Blob | undefined) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) {
      setUrl(undefined)
      return
    }
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

interface View {
  name: string
  type: string
  blob?: Blob
}

/** What the user sees. Private-note files are decrypted in memory only while the vault is unlocked. */
function useView(a: Attachment, vault: VaultApi | undefined): View | 'failed' | null {
  const [v, setV] = useState<View | 'failed' | null>(a.encrypted ? null : { name: a.name, type: a.type, blob: a.blob })
  const unlocked = vault?.status === 'unlocked'
  useEffect(() => {
    if (!a.encrypted) {
      setV({ name: a.name, type: a.type, blob: a.blob })
      return
    }
    let live = true
    void (async () => {
      try {
        if (!vault || !unlocked || !a.encMeta) throw new Error('locked')
        const meta = parseAttachmentMeta(await vault.decrypt(a.encMeta))
        if (!meta) throw new Error('bad metadata')
        const blob = a.blob ? new Blob([await vault.decryptBytes(await a.blob.arrayBuffer())], { type: meta.type }) : undefined
        if (live) setV({ name: meta.name, type: meta.type, blob })
      } catch {
        if (live) setV('failed')
      }
    })()
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.id, a.encrypted, a.encMeta, a.blob, a.name, a.type, unlocked])
  return v
}

function Item({ a, cloud, vault }: { a: Attachment; cloud: boolean; vault: VaultApi | undefined }) {
  const confirm = useConfirm()
  const view = useView(a, vault)
  const shown = view && view !== 'failed' ? view : null
  const url = useObjectUrl(shown?.blob)
  const [fetching, setFetching] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const name = shown?.name ?? (view === 'failed' ? 'Could not be decrypted' : 'Decrypting')
  const kind = shown ? kindOf(shown.type) : 'file'

  const fetchFile = async () => {
    setFetching(true)
    setProblem(null)
    try {
      await downloadAttachment(a.id)
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Download failed.')
    } finally {
      setFetching(false)
    }
  }
  const rename = async () => {
    const clean = editing === null ? null : cleanName(editing)
    if (!clean || !shown) return
    if (!(await confirm({ intent: 'edit', entity: 'attachment', name: shown.name }))) return
    if (a.encrypted && vault) await updateEncMeta(a.id, await vault.encrypt({ name: clean, type: shown.type, size: a.size }))
    else await renameAttachment(a.id, clean)
    setEditing(null)
  }
  return (
    <figure>
      {url && kind === 'image' && <img src={url} alt={name} loading="lazy" />}
      {url && kind === 'audio' && <audio controls src={url} aria-label={name} />}
      {url && kind === 'video' && <video controls src={url} aria-label={name} playsInline />}
      {url && kind === 'file' && (
        <a className="link" href={url} download={name}>
          Download {name}
        </a>
      )}
      {!a.blob && (
        <button className="btn" disabled={fetching} onClick={() => void fetchFile()}>
          {fetching ? 'Downloading' : `Download ${name}`}
        </button>
      )}
      {problem && (
        <span className="err" role="alert">
          {problem}
        </span>
      )}
      {editing === null ? (
        <figcaption>{name}</figcaption>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void rename()
          }}
        >
          <input className="search" aria-label="Attachment name" value={editing} onChange={(e) => setEditing(e.target.value)} autoFocus />
        </form>
      )}
      {cloud && <small>{a.syncState === 'pending' ? 'Waiting to upload' : a.syncState === 'remote' ? 'On the server' : 'Backed up'}</small>}
      <span className="meta">
        {shown && (
          <button
            type="button"
            className={editing === null ? 'btn sm edit icon-only' : 'btn sm cancel icon-only'}
            aria-label={editing === null ? 'Rename attachment' : 'Cancel rename'}
            title={editing === null ? 'Rename' : 'Cancel'}
            onClick={() => setEditing(editing === null ? shown.name : null)}
          >
            <Icon name={editing === null ? 'edit' : 'x'} size={14} />
          </button>
        )}
        <button
          type="button"
          className="btn sm cancel icon-only"
          aria-label={`Remove ${name}`}
          title="Remove"
          onClick={async () => {
            if (await confirm({ intent: 'delete', entity: kind === 'file' ? 'file' : kind, name })) await removeAttachment(a.id)
          }}
        >
          <Icon name="trash" size={14} />
        </button>
      </span>
    </figure>
  )
}

/** Files for a note. With `private`, every file is encrypted on this device first and its name and type are hidden from the server. */
export function NoteAttachments({ noteId, private: isPrivate = false }: { noteId: string; private?: boolean }) {
  const items = useAttachments(noteId)
  const { configured } = useAuth()
  const vault = useVault()
  const [settings] = useAppSettings()
  const [panel, setPanel] = useState<'none' | 'audio' | 'draw'>('none')
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const maxBytes = settings.notes.maxAttachmentMb * 1048576

  const add = async (file: File) => {
    try {
      if (isPrivate && vault.status !== 'unlocked') throw new Error('Unlock your vault to add files to a private note.')
      await addAttachment(noteId, file, maxBytes, isPrivate ? { encryptBytes: vault.encryptBytes, encryptMeta: vault.encrypt } : undefined)
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add the file.')
      return false
    }
  }
  const onPick = async (files: FileList | null) => {
    setError(null)
    for (const f of Array.from(files ?? [])) await add(f)
  }
  const saveBlob = async (blob: Blob, base: string, ext: string) => {
    setError(null)
    if (await add(new File([blob], `${base} ${new Date().toLocaleString()}.${ext}`.replace(/[/:]/g, '-'), { type: blob.type })))
      setPanel('none')
  }
  const toggle = (p: 'audio' | 'draw') => setPanel(panel === p ? 'none' : p)
  const audioExt = (t: string) => (t.includes('mp4') ? 'm4a' : t.includes('ogg') ? 'ogg' : 'webm')
  const clear = (e: React.ChangeEvent<HTMLInputElement>) => {
    void onPick(e.target.files)
    e.target.value = ''
  }

  return (
    <div className="attach">
      <div className="note-icon-group">
        <button
          type="button"
          className="btn sm icon-only"
          aria-label="Add files"
          title="Add files"
          onClick={() => fileInput.current?.click()}
        >
          <Icon name="paperclip" size={15} />
        </button>
        <label className="btn sm icon-only" aria-label="Take photo" title="Take photo">
          <Icon name="camera" size={15} />
          <input type="file" accept="image/*" capture="environment" hidden onChange={clear} />
        </label>
        <button
          type="button"
          className={panel === 'audio' ? 'btn sm icon-only active-mauve' : 'btn sm icon-only'}
          aria-label="Record audio"
          title="Record audio"
          aria-expanded={panel === 'audio'}
          onClick={() => toggle('audio')}
        >
          <Icon name="mic" size={15} />
        </button>
        <button
          type="button"
          className={panel === 'draw' ? 'btn sm icon-only active-mauve' : 'btn sm icon-only'}
          aria-label="Draw"
          title="Draw"
          aria-expanded={panel === 'draw'}
          onClick={() => toggle('draw')}
        >
          <Icon name="brush" size={15} />
        </button>
        <input ref={fileInput} type="file" multiple hidden accept="image/*,audio/*,video/*,application/pdf,text/plain" onChange={clear} />
      </div>
      {isPrivate && (
        <small>
          Files are encrypted on this device before they are saved or uploaded. Their names and types are hidden too; only their approximate
          size is visible.
        </small>
      )}
      {error && (
        <span className="err" role="alert">
          {error}
        </span>
      )}
      {panel === 'audio' && <AudioRecorder onCancel={() => setPanel('none')} onSave={(b) => saveBlob(b, 'Recording', audioExt(b.type))} />}
      {panel === 'draw' && <DrawingCanvas onCancel={() => setPanel('none')} onSave={(b) => saveBlob(b, 'Drawing', 'png')} />}
      {items.length > 0 && !configured && <small>Attachments are saved on this device only. Sign in to back them up.</small>}
      <div className="thumbs">
        {items.map((a) => (
          <Item key={a.id} a={a} cloud={configured} vault={isPrivate ? vault : undefined} />
        ))}
      </div>
    </div>
  )
}
