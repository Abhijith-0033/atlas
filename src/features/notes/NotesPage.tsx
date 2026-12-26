import { useEffect, useState } from 'react'
import { useRecords } from '@/core/queries'
import type { Entity } from '@/core/db'
import { useEntityMutations } from '@/core/createEntityModule'
import { EntityPage, type EntityView } from '@/shared/patterns/EntityPage'
import { CollaboratorModal } from '@/shared/patterns/CollaboratorModal'
import { SharedWithMe } from '@/shared/patterns/SharedWithMe'
import { TemplatesModal } from '@/shared/patterns/TemplatesModal'
import { AppSelect } from '@/shared/ui/AppSelect'
import { Icon } from '@/shared/ui/Icon'
import { folderEntity, noteEntity } from '@/domain/entities'
import { PrivateNotes } from './PrivateNotes'
import { NoteAttachments } from './NoteAttachments'
import { NoteViewer } from './NoteViewer'
import { purgeOrphanAttachments } from '@/core/attachments'
import { folderOptions, folderPath, noteInFolder, type FolderFilter } from '@/domain/notes/folders'

const sortNotes = (a: Entity, b: Entity) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt - a.updatedAt

export function NotesPage() {
  const [tab, setTab] = useState<'notes' | 'folders' | 'private'>('notes')
  const [folder, setFolder] = useState<FolderFilter>('all')
  const [shareNote, setShareNote] = useState<Entity | null>(null)
  const [openNoteId, setOpenNoteId] = useState<string | null>(null)
  const [tplOpen, setTplOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<((r: Entity) => void) | null>(null)
  const [editTarget, setEditTarget] = useState<((r: Entity) => void) | null>(null)
  const notes = useRecords('notes')
  const openNote = openNoteId ? (notes.find((n) => n.id === openNoteId) ?? null) : null
  const folders = useRecords('folders')
  const m = useEntityMutations(noteEntity)
  useEffect(() => {
    void purgeOrphanAttachments()
  }, [])

  const switcher = (
    <div className="tabs" role="group" aria-label="Section" style={{ margin: 0 }}>
      {(['notes', 'folders', 'private'] as const).map((t) => (
        <button key={t} className="tab" aria-pressed={tab === t} onClick={() => setTab(t)}>
          {{ notes: 'Notes', folders: 'Folders', private: 'Private' }[t]}
        </button>
      ))}
    </div>
  )
  if (tab === 'private') return <PrivateNotes toolbar={switcher} />
  if (tab === 'folders') return <EntityPage cfg={folderEntity} toolbar={switcher} />

  const inFolder = (r: Entity) => noteInFolder(r, folder, folders)
  const views: EntityView[] = [
    { id: 'all', label: 'All', test: (r) => !r.archived && inFolder(r) },
    { id: 'pinned', label: 'Pinned', test: (r) => !!r.pinned && !r.archived && inFolder(r) },
    { id: 'favorite', label: 'Favorites', test: (r) => !!r.favorite && !r.archived && inFolder(r) },
    { id: 'archived', label: 'Archived', test: (r) => !!r.archived && inFolder(r) },
  ]
  const folderPicker = (
    <AppSelect
      variant="pill"
      ariaLabel="Filter by folder"
      value={folder}
      options={[
        { value: 'all', label: 'All folders' },
        { value: 'none', label: 'Unfiled' },
        ...folderOptions(folders).map((o) => ({ value: o.id, label: o.label })),
      ]}
      onChange={setFolder}
    />
  )
  return (
    <>
      <EntityPage
        cfg={noteEntity}
        views={views}
        sort={sortNotes}
        toolbar={
          <>
            <button
              type="button"
              className="btn icon-only"
              aria-label="Note templates"
              title="Note templates"
              onClick={() => setTplOpen(true)}
            >
              <Icon name="checklist" size={18} />
            </button>
            {switcher}
            {folderPicker}
          </>
        }
        renderBody={({ rows, onEdit, onDelete }) => {
          if (rows.length === 0) return <p className="empty">Nothing here. Tap + to add a note.</p>
          return (
            <div className="notes-grid">
              {rows.map((n) => {
                const body = typeof n.body === 'string' ? n.body.trim() : ''
                const folderName =
                  typeof n.folderId === 'string' && folders.some((f) => f.id === n.folderId) ? folderPath(n.folderId, folders) : null
                const openIt = () => {
                  setEditTarget(() => onEdit)
                  setDeleteTarget(() => onDelete)
                  setOpenNoteId(n.id)
                }
                return (
                  <article className="note-card" key={n.id} data-pinned={Boolean(n.pinned)}>
                    <div className="note-card-head">
                      <button type="button" className="note-card-open" onClick={openIt}>
                        <h3 className="note-card-title">{String(n.title)}</h3>
                      </button>
                      <div className="note-icon-group">
                        <button
                          type="button"
                          className={n.pinned ? 'btn sm icon-only active-peach' : 'btn sm icon-only'}
                          aria-label={n.pinned ? 'Unpin note' : 'Pin note'}
                          title={n.pinned ? 'Unpin' : 'Pin'}
                          aria-pressed={Boolean(n.pinned)}
                          onClick={() => void m.quickSet(n, !n.pinned, 'pinned')}
                        >
                          <Icon name="pin" size={14} />
                        </button>
                        <button
                          type="button"
                          className={n.favorite ? 'btn sm icon-only active-peach' : 'btn sm icon-only'}
                          aria-label={n.favorite ? 'Remove favorite' : 'Favorite note'}
                          title={n.favorite ? 'Remove favorite' : 'Favorite'}
                          aria-pressed={Boolean(n.favorite)}
                          onClick={() => void m.quickSet(n, !n.favorite, 'favorite')}
                        >
                          <Icon name="star" size={14} />
                        </button>
                      </div>
                    </div>

                    <button type="button" className="note-card-open note-card-preview-btn" onClick={openIt}>
                      {body ? (
                        <p className="note-card-preview">{body}</p>
                      ) : (
                        <p className="note-card-preview" style={{ fontStyle: 'italic' }}>
                          Empty note
                        </p>
                      )}
                    </button>

                    {folderName && (
                      <div className="meta">
                        <span className="chip p-normal">{folderName}</span>
                      </div>
                    )}

                    <NoteAttachments noteId={n.id} />

                    <div className="note-card-foot">
                      <div className="note-icon-group">
                        <button
                          type="button"
                          className="btn sm icon-only"
                          aria-label={`Collaborators for ${String(n.title)}`}
                          title="Collaborators"
                          onClick={() => setShareNote(n)}
                        >
                          <Icon name="users" size={14} />
                        </button>
                        <button
                          type="button"
                          className={n.archived ? 'btn sm icon-only active-mauve' : 'btn sm icon-only'}
                          aria-label={n.archived ? 'Unarchive note' : 'Archive note'}
                          title={n.archived ? 'Unarchive' : 'Archive'}
                          aria-pressed={Boolean(n.archived)}
                          onClick={() => void m.quickSet(n, !n.archived, 'archived')}
                        >
                          <Icon name="archive" size={14} />
                        </button>
                      </div>
                      <div className="note-icon-group">
                        <button
                          type="button"
                          className="btn sm edit icon-only"
                          aria-label={`Edit ${String(n.title)}`}
                          title="Edit"
                          onClick={() => onEdit(n)}
                        >
                          <Icon name="edit" size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn sm cancel icon-only"
                          aria-label={`Delete ${String(n.title)}`}
                          title="Delete"
                          onClick={() => onDelete(n)}
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )
        }}
      />
      <SharedWithMe entity="notes" />
      <TemplatesModal open={tplOpen} initialTab="notes" onClose={() => setTplOpen(false)} />
      <NoteViewer
        note={openNote}
        folderName={
          openNote && typeof openNote.folderId === 'string' && folders.some((f) => f.id === openNote.folderId)
            ? folderPath(openNote.folderId, folders)
            : null
        }
        onClose={() => setOpenNoteId(null)}
        onEdit={(n) => editTarget?.(n)}
        onDelete={(n) => deleteTarget?.(n)}
        onShare={(n) => setShareNote(n)}
        onTogglePin={(n) => void m.quickSet(n, !n.pinned, 'pinned')}
        onToggleFavorite={(n) => void m.quickSet(n, !n.favorite, 'favorite')}
      />
      {shareNote && (
        <CollaboratorModal
          open
          entity="notes"
          recordId={shareNote.id}
          recordTitle={String(shareNote.title)}
          onClose={() => setShareNote(null)}
        />
      )}
    </>
  )
}
