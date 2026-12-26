import { useEffect, useState, type FormEvent, type ReactNode, lazy, Suspense } from 'react'
import { useRecords } from '@/core/queries'
import type { Entity } from '@/core/db'
import { APP_DEFAULTS } from '@/core/config/defaults'
import { useVault } from '@/core/crypto/VaultProvider'
import { useEntityMutations } from '@/core/createEntityModule'
import { Modal } from '@/shared/ui/Modal'
import { AppSelect } from '@/shared/ui/AppSelect'
import {
  cleanFolder,
  folderCounts,
  inPrivateFolder,
  renameFolder,
  type PlainPrivate,
  type PrivateFilter,
} from '@/domain/notes/privateFolders'
import { docToPlainText, plainTextToDoc } from '@/domain/notes/richtext'
import { NoteAttachments } from './NoteAttachments'
import { VaultSettings } from './VaultSettings'

const RichTextEditor = lazy(() => import('@/shared/patterns/RichTextEditor'))
import { vaultNoteEntity } from '@/domain/entities'

function Setup() {
  const vault = useVault()
  const min = APP_DEFAULTS.vault.minPasswordLength
  const [pw, setPw] = useState(''),
    [pw2, setPw2] = useState(''),
    [ack, setAck] = useState(false)
  const [error, setError] = useState<string | null>(null),
    [busy, setBusy] = useState(false)
  const [recovery, setRecovery] = useState<string | null>(null),
    [saved, setSaved] = useState(false)
  if (recovery)
    return (
      <div className="callout">
        <h2>Save your recovery key</h2>
        <p>This is the only time it is shown. If you forget your password, this key is the only way back in.</p>
        <p className="recovery" data-testid="recovery-key">
          {recovery}
        </p>
        <button className="btn" onClick={() => void navigator.clipboard?.writeText(recovery)}>
          Copy key
        </button>
        <label className="check">
          <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
          <span>I have stored my recovery key somewhere safe</span>
        </label>
        <button className="btn primary" disabled={!saved} onClick={() => setRecovery(null)}>
          Continue
        </button>
      </div>
    )
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pw.length < min) return setError(`Use at least ${min} characters.`)
    if (pw !== pw2) return setError('The passwords do not match.')
    setError(null)
    setBusy(true)
    try {
      setRecovery(await vault.setup(pw))
    } catch {
      setError('Could not create the vault on this device.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} noValidate>
      <div className="callout warn">
        <strong>Read this first.</strong> Private notes are encrypted on this device before they are saved or synced. We cannot read them
        and cannot reset your password. If you lose both your password and your recovery key, the notes cannot be recovered.
      </div>
      <div className="field">
        <label htmlFor="vpw">Vault password</label>
        <input id="vpw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="vpw2">Confirm password</label>
        <input id="vpw2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        {error && (
          <span className="err" role="alert">
            {error}
          </span>
        )}
      </div>
      <label className="check">
        <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
        <span>I understand that lost passwords and recovery keys cannot be recovered</span>
      </label>
      <button className="btn primary" disabled={!ack || busy}>
        {busy ? 'Creating' : 'Create vault'}
      </button>
    </form>
  )
}

function Unlock() {
  const vault = useVault()
  const [secret, setSecret] = useState(''),
    [useRecovery, setUseRecovery] = useState(false),
    [error, setError] = useState<string | null>(null),
    [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(await vault.unlock(secret, useRecovery ? 'recovery' : 'password'))
    setBusy(false)
  }
  return (
    <form onSubmit={submit}>
      <p>Private notes are locked.</p>
      {vault.biometric.enabled && (
        <p>
          <button type="button" className="btn primary" onClick={async () => setError(await vault.unlockBiometric())}>
            Unlock with biometrics
          </button>
        </p>
      )}
      <div className="field">
        <label htmlFor="usecret">{useRecovery ? 'Recovery key' : 'Vault password'}</label>
        <input
          id="usecret"
          type={useRecovery ? 'text' : 'password'}
          autoComplete={useRecovery ? 'off' : 'current-password'}
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
        />
        {error && (
          <span className="err" role="alert">
            {error}
          </span>
        )}
      </div>
      <button className="btn primary" disabled={busy || !secret || vault.waitSeconds > 0}>
        {vault.waitSeconds > 0 ? `Wait ${vault.waitSeconds}s` : 'Unlock'}
      </button>{' '}
      <button
        type="button"
        className="link"
        onClick={() => {
          setUseRecovery(!useRecovery)
          setSecret('')
          setError(null)
        }}
      >
        {useRecovery ? 'Use my password' : 'Use my recovery key'}
      </button>
    </form>
  )
}

type Plain = PlainPrivate

function List() {
  const vault = useVault()
  const { decrypt } = vault
  const m = useEntityMutations(vaultNoteEntity)
  const rows = useRecords('vaultNotes')
  const [plain, setPlain] = useState<Record<string, Plain | null>>({})
  const [editing, setEditing] = useState<Entity | 'new' | null>(null)
  const [draft, setDraft] = useState<Plain>({ title: '', body: '' })
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<PrivateFilter>('all')
  const [renaming, setRenaming] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void (async () => {
      const out: Record<string, Plain | null> = {}
      for (const r of rows) {
        try {
          out[r.id] = await decrypt<Plain>(String(r.cipher))
        } catch {
          out[r.id] = null
        }
      }
      if (live) setPlain(out)
    })()
    return () => {
      live = false
    }
  }, [rows, decrypt])
  const open = (r: Entity | 'new') => {
    setError(null)
    const p: Plain = r === 'new' ? { title: '', body: '' } : (plain[r.id] ?? { title: '', body: '' })
    setDraft({ ...p, doc: p.doc ?? (p.body ? JSON.stringify(plainTextToDoc(p.body)) : undefined) }) // older plain notes open in the editor unchanged
    setEditing(r)
  }
  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!draft.title.trim()) return setError('Title is required')
    const body = {
      label: 'Private note',
      cipher: await vault.encrypt({
        title: draft.title.trim(),
        body: draft.doc ? docToPlainText(draft.doc) : draft.body,
        doc: draft.doc,
        folder: cleanFolder(draft.folder),
      }),
    }
    const ok = editing === 'new' ? await m.create(body) : editing ? await m.update(editing, body) : false
    if (ok) setEditing(null)
  }
  const known = Object.values(plain).filter((p): p is Plain => !!p)
  const folders = folderCounts(known)
  const visible = rows.filter((r) => {
    const p = plain[r.id]
    return p ? inPrivateFolder(p, filter) : filter === 'all'
  })
  const renameFolderTo = async (to: string) => {
    const from = filter
    const items = await Promise.all(
      visible
        .flatMap((r) => (plain[r.id] ? [{ r, p: renameFolder(plain[r.id]!, from, to) }] : []))
        .map(async ({ r, p }) => ({ rec: r, input: { label: 'Private note', cipher: await vault.encrypt(p) } })),
    )
    if (await m.bulkUpdate(items, `Folder renamed to "${cleanFolder(to) ?? 'no folder'}"`)) {
      setFilter(cleanFolder(to) ?? 'all')
      setRenaming(null)
    }
  }
  return (
    <div>
      <div className="bar">
        <button className="btn primary" onClick={() => open('new')}>
          New private note
        </button>
        <button className="btn" onClick={vault.lock}>
          Lock now
        </button>
      </div>
      <div className="bar">
        <AppSelect
          variant="pill"
          ariaLabel="Filter by private folder"
          value={filter}
          options={[
            { value: 'all', label: 'All private notes' },
            { value: 'none', label: 'No folder' },
            ...folders.map((f) => ({ value: f.name, label: `${f.name} (${f.count})` })),
          ]}
          onChange={(v) => {
            setFilter(v)
            setRenaming(null)
          }}
        />
        {filter !== 'all' && filter !== 'none' && (
          <button className="btn" onClick={() => setRenaming(filter)}>
            Rename folder
          </button>
        )}
      </div>
      {renaming !== null && (
        <form
          className="bar"
          onSubmit={(e) => {
            e.preventDefault()
            void renameFolderTo(String(new FormData(e.currentTarget).get('name') ?? ''))
          }}
        >
          <input className="search" name="name" aria-label="New folder name" defaultValue={renaming} autoFocus />
          <button className="btn primary">Rename</button>
          <button type="button" className="btn" onClick={() => setRenaming(null)}>
            Cancel
          </button>
        </form>
      )}
      {visible.length === 0 && <p className="empty">{rows.length === 0 ? 'No private notes yet.' : 'No private notes in this folder.'}</p>}
      {visible.map((r) => (
        <div className="row" key={r.id}>
          <div className="grow">
            {plain[r.id] === null ? (
              <em>Could not be decrypted</em>
            ) : (
              <>
                <strong>{plain[r.id]?.title ?? '…'}</strong>
                {plain[r.id]?.folder && <small>Folder: {plain[r.id]?.folder}</small>}
                <small>{plain[r.id]?.body}</small>
                <NoteAttachments noteId={r.id} private />
              </>
            )}
          </div>
          <button className="btn" disabled={!plain[r.id]} onClick={() => open(r)}>
            Edit
          </button>
          <button className="btn" onClick={() => void m.remove(r)}>
            Delete
          </button>
        </div>
      ))}
      <VaultSettings />
      <Modal open={editing !== null} onClose={() => setEditing(null)} labelledBy="pn-title">
        <form onSubmit={save} noValidate>
          <h2 id="pn-title">{editing === 'new' ? 'New private note' : 'Edit private note'}</h2>
          <div className="field">
            <label htmlFor="pn-t">Title</label>
            <input id="pn-t" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            {error && (
              <span className="err" role="alert">
                {error}
              </span>
            )}
          </div>
          <div className="field">
            <label htmlFor="pn-f">Folder (optional)</label>
            <input
              id="pn-f"
              list="pn-folders"
              value={draft.folder ?? ''}
              onChange={(e) => setDraft({ ...draft, folder: e.target.value })}
            />
            <datalist id="pn-folders">
              {folders.map((f) => (
                <option key={f.name} value={f.name} />
              ))}
            </datalist>
          </div>
          <div className="field">
            <label htmlFor="pn-b">Note</label>
            <Suspense fallback={<p className="note">Loading editor…</p>}>
              <RichTextEditor
                id="pn-b"
                label="Note"
                value={draft.doc ?? ''}
                onChange={(json) => setDraft((d) => ({ ...d, doc: json, body: docToPlainText(json) }))}
              />
            </Suspense>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button className="btn primary">{editing === 'new' ? 'Add note' : 'Review and save'}</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export function PrivateNotes({ toolbar }: { toolbar: ReactNode }) {
  const { status } = useVault()
  return (
    <section>
      <h1>Private notes</h1>
      <div className="bar">{toolbar}</div>
      {status === 'loading' ? null : status === 'none' ? <Setup /> : status === 'locked' ? <Unlock /> : <List />}
    </section>
  )
}
