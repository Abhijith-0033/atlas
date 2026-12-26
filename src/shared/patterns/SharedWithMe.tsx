import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '@/core/auth/AuthProvider'
import { listSharedWithMe, removeCollaborator, updateSharedRecord, type SharedRecord } from '@/core/collab/collabApi'
import { canEditSharedRecord, formatHandle, type CollabEntity } from '@/domain/collab/rules'
import { Icon } from '@/shared/ui/Icon'
import { Modal } from '@/shared/ui/Modal'
import { useToast } from '@/shared/ui/Toast'

interface Props {
  entity: CollabEntity
}

/** Shows accepted records shared with or assigned to the signed-in user, directly synced with Supabase. */
export function SharedWithMe({ entity }: Props) {
  const auth = useAuth()
  const toast = useToast()
  const [items, setItems] = useState<SharedRecord[]>([])
  const [editing, setEditing] = useState<SharedRecord | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!auth.configured || !auth.session) return
    setItems(await listSharedWithMe(entity))
  }, [auth.configured, auth.session, entity])

  useEffect(() => {
    void load()
  }, [load])

  if (!auth.configured || !auth.session || items.length === 0) return null

  const toggleTaskDone = async (sr: SharedRecord, checked: boolean) => {
    setBusyId(sr.collab.record_id)
    const nextStatus = checked ? 'completed' : 'not_started'
    const res = await updateSharedRecord(sr.collab.record_id, sr, {
      status: nextStatus,
      completedAt: checked ? Date.now() : undefined,
    })
    setBusyId(null)
    if (res.error) {
      toast.push(res.error)
      return
    }
    if (res.updated) {
      setItems((prev) => prev.map((x) => (x.collab.id === sr.collab.id ? { ...x, ...res.updated! } : x)))
      toast.push(checked ? 'Marked completed — owner notified' : 'Reopened task')
    }
  }

  const openEditor = (sr: SharedRecord) => {
    setTitle(String(sr.data.title ?? sr.data.name ?? ''))
    setBody(String(sr.data.description ?? sr.data.body ?? ''))
    setEditing(sr)
  }

  const saveEdit = async (e: FormEvent) => {
    e.preventDefault()
    if (!editing) return
    const patch: Record<string, unknown> =
      entity === 'habits'
        ? { name: title.trim() }
        : entity === 'notes'
          ? { title: title.trim(), body }
          : { title: title.trim(), description: body }
    const res = await updateSharedRecord(editing.collab.record_id, editing, patch)
    if (res.error) {
      toast.push(res.error)
      return
    }
    if (res.updated) {
      setItems((prev) => prev.map((x) => (x.collab.id === editing.collab.id ? { ...x, ...res.updated! } : x)))
      setEditing(null)
      toast.push('Shared record updated')
    }
  }

  const leave = async (sr: SharedRecord) => {
    const err = await removeCollaborator(sr.collab.id)
    if (err) {
      toast.push(err)
      return
    }
    setItems((prev) => prev.filter((x) => x.collab.id !== sr.collab.id))
    toast.push('Left shared item')
  }

  return (
    <section aria-label={`Shared ${entity}`} style={{ marginTop: 24 }}>
      <h2>{entity === 'tasks' ? 'Assigned & Shared With You' : `Shared ${entity}`}</h2>
      <div className="task-stack">
        {items.map((sr) => {
          const canEdit = canEditSharedRecord(sr.collab.role, entity, sr.collab.is_assignee)
          const label = String(sr.data.title ?? sr.data.name ?? sr.collab.record_snapshot?.title ?? 'Untitled')
          const isDone = sr.data.status === 'completed'
          const ownerHandle = formatHandle(sr.collab.owner_profile?.username ?? 'owner')
          return (
            <article className="task-card" key={sr.collab.id} style={{ flexWrap: 'wrap' }}>
              {entity === 'tasks' && canEdit && (
                <input
                  type="checkbox"
                  disabled={busyId === sr.collab.record_id}
                  aria-label={`Mark assigned task ${label} complete`}
                  checked={isDone}
                  onChange={(e) => void toggleTaskDone(sr, e.target.checked)}
                />
              )}
              <div className="task-card-body">
                <strong className={isDone ? 'task-card-title done' : 'task-card-title'}>{label}</strong>
                <div className="meta">
                  <span>From {ownerHandle}</span>
                  <span className="chip p-low">{sr.collab.role === 'editor' ? 'Editor' : 'Viewer'}</span>
                  {sr.collab.is_assignee && <span className="chip p-high">Assigned to you</span>}
                  {typeof sr.data.dueDate === 'string' && sr.data.dueDate && <span>Due {sr.data.dueDate}</span>}
                </div>
              </div>
              <div className="ecard-actions">
                {canEdit && (
                  <button
                    type="button"
                    className="btn sm edit icon-only"
                    aria-label={`Edit ${label}`}
                    title="Edit"
                    onClick={() => openEditor(sr)}
                  >
                    <Icon name="edit" size={14} />
                  </button>
                )}
                <button
                  type="button"
                  className="btn sm cancel icon-only"
                  aria-label={`Leave ${label}`}
                  title="Leave shared item"
                  onClick={() => void leave(sr)}
                >
                  <Icon name="logout" size={14} />
                </button>
              </div>
            </article>
          )
        })}
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} labelledBy="shared-edit-title">
        <form onSubmit={(e) => void saveEdit(e)}>
          <h2 id="shared-edit-title">Edit shared {entity.slice(0, -1)}</h2>
          <div className="field">
            <label htmlFor="se-title">Title</label>
            <input id="se-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          {entity !== 'habits' && (
            <div className="field">
              <label htmlFor="se-body">{entity === 'notes' ? 'Content' : 'Description'}</label>
              <textarea id="se-body" rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
            </div>
          )}
          <div className="modal-actions">
            <button type="button" className="btn cancel" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button type="submit" className="btn primary">
              Save changes
            </button>
          </div>
        </form>
      </Modal>
    </section>
  )
}
