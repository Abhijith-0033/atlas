import type { ReactNode } from 'react'
import type { Entity } from '@/core/db'
import { isSafeLink, parseDoc, plainTextToDoc, sanitizeDoc, type DocNode } from '@/domain/notes/richtext'
import { useFormats } from '@/shared/hooks/useT'
import { toDateKey } from '@/shared/lib/date'
import { Icon } from '@/shared/ui/Icon'
import { Modal } from '@/shared/ui/Modal'
import { NoteAttachments } from './NoteAttachments'

interface Props {
  note: Entity | null
  folderName: string | null
  onClose: () => void
  onEdit: (note: Entity) => void
  onDelete: (note: Entity) => void
  onShare: (note: Entity) => void
  onTogglePin: (note: Entity) => void
  onToggleFavorite: (note: Entity) => void
}

function renderInline(node: DocNode, key: number): ReactNode {
  if (node.type === 'hardBreak') return <br key={key} />
  let el: ReactNode = node.text ?? ''
  if (node.marks) {
    for (const mark of node.marks) {
      if (mark.type === 'bold') el = <strong>{el}</strong>
      else if (mark.type === 'italic') el = <em>{el}</em>
      else if (mark.type === 'code') el = <code>{el}</code>
      else if (mark.type === 'link' && isSafeLink(mark.attrs?.href)) {
        el = (
          <a href={String(mark.attrs.href)} target="_blank" rel="noopener noreferrer nofollow">
            {el}
          </a>
        )
      }
    }
  }
  return <span key={key}>{el}</span>
}

function renderNode(node: DocNode, key: number): ReactNode {
  const kids = (node.content ?? []).map((child, i) =>
    child.text !== undefined || child.type === 'hardBreak' ? renderInline(child, i) : renderNode(child, i),
  )
  switch (node.type) {
    case 'doc':
      return <>{kids}</>
    case 'paragraph':
      return <p key={key}>{kids.length > 0 ? kids : '\u00A0'}</p>
    case 'heading': {
      const level = Number(node.attrs?.level ?? 2)
      return level === 3 ? <h3 key={key}>{kids}</h3> : <h2 key={key}>{kids}</h2>
    }
    case 'bulletList':
      return <ul key={key}>{kids}</ul>
    case 'orderedList':
      return <ol key={key}>{kids}</ol>
    case 'listItem':
      return <li key={key}>{kids}</li>
    case 'taskList':
      return (
        <ul key={key} data-type="taskList">
          {kids}
        </ul>
      )
    case 'taskItem': {
      const checked = Boolean(node.attrs?.checked)
      return (
        <li key={key} data-checked={checked ? 'true' : 'false'}>
          <label>
            <input type="checkbox" checked={checked} readOnly aria-label={checked ? 'Completed item' : 'Incomplete item'} />
          </label>
          <div>{kids}</div>
        </li>
      )
    }
    case 'blockquote':
      return <blockquote key={key}>{kids}</blockquote>
    case 'codeBlock':
      return (
        <pre key={key}>
          <code>{kids}</code>
        </pre>
      )
    default:
      return kids.length > 0 ? <div key={key}>{kids}</div> : null
  }
}

/** Full readable view of a note (never injects raw HTML — renders sanitized ProseMirror JSON safely via React). */
export function NoteViewer({ note, folderName, onClose, onEdit, onDelete, onShare, onTogglePin, onToggleFavorite }: Props) {
  const fmt = useFormats()
  if (!note) return null
  const rawDoc = typeof note.doc === 'string' ? parseDoc(note.doc) : null
  const doc = sanitizeDoc(rawDoc ?? plainTextToDoc(typeof note.body === 'string' ? note.body : ''))
  const hasContent = (typeof note.body === 'string' && note.body.trim().length > 0) || Boolean(rawDoc)

  return (
    <Modal open={note !== null} onClose={onClose} labelledBy="note-view-title">
      <div className="note-view-head">
        <div>
          <h2 id="note-view-title" style={{ margin: 0 }}>
            {String(note.title)}
          </h2>
          <div className="meta" style={{ marginTop: 6 }}>
            <span>Updated {fmt.date(toDateKey(new Date(note.updatedAt)))}</span>
            {folderName && <span className="chip p-normal">{folderName}</span>}
            {Boolean(note.pinned) && <span className="chip p-high">Pinned</span>}
            {Boolean(note.favorite) && <span className="chip p-low">Favorite</span>}
          </div>
        </div>
        <div className="note-icon-group">
          <button
            type="button"
            className={note.pinned ? 'btn sm icon-only active-peach' : 'btn sm icon-only'}
            aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
            title={note.pinned ? 'Unpin' : 'Pin'}
            onClick={() => onTogglePin(note)}
          >
            <Icon name="pin" size={14} />
          </button>
          <button
            type="button"
            className={note.favorite ? 'btn sm icon-only active-peach' : 'btn sm icon-only'}
            aria-label={note.favorite ? 'Remove favorite' : 'Favorite note'}
            title={note.favorite ? 'Remove favorite' : 'Favorite'}
            onClick={() => onToggleFavorite(note)}
          >
            <Icon name="star" size={14} />
          </button>
        </div>
      </div>

      <div className="note-view-body rte-body">
        {hasContent ? renderNode(doc, 0) : <p className="note">This note is empty. Click Edit to write something.</p>}
      </div>

      <NoteAttachments noteId={note.id} />

      <div className="modal-actions" style={{ justifyContent: 'space-between' }}>
        <div className="note-icon-group">
          <button
            type="button"
            className="btn sm icon-only"
            aria-label="Collaborators"
            title="Collaborators"
            onClick={() => onShare(note)}
          >
            <Icon name="users" size={15} />
          </button>
          <button
            type="button"
            className="btn sm edit icon-only"
            aria-label="Edit note"
            title="Edit"
            onClick={() => {
              onClose()
              onEdit(note)
            }}
          >
            <Icon name="edit" size={15} />
          </button>
          <button
            type="button"
            className="btn sm cancel icon-only"
            aria-label="Delete note"
            title="Delete"
            onClick={() => {
              onClose()
              onDelete(note)
            }}
          >
            <Icon name="trash" size={15} />
          </button>
        </div>
        <button type="button" className="btn cancel" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  )
}
