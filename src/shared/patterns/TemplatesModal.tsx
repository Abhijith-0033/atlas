import { useState } from 'react'
import { useEntityMutations } from '@/core/createEntityModule'
import { noteEntity, subtaskEntity, taskEntity } from '@/domain/entities'
import { CHECKLIST_TEMPLATES, NOTE_TEMPLATES, type ChecklistTemplate, type NoteTemplate } from '@/domain/templates/catalog'
import { docToPlainText } from '@/domain/notes/richtext'
import { toDateKey } from '@/shared/lib/date'
import { Icon } from '@/shared/ui/Icon'
import { Modal } from '@/shared/ui/Modal'
import { useToast } from '@/shared/ui/Toast'

interface Props {
  open: boolean
  initialTab?: 'checklists' | 'notes'
  onClose: () => void
  onCreated?: (kind: 'task' | 'note') => void
}

/** Reusable Templates picker: creates a Task + Subtasks checklist or a structured rich-text Note in one click. */
export function TemplatesModal({ open, initialTab = 'checklists', onClose, onCreated }: Props) {
  const [tab, setTab] = useState<'checklists' | 'notes'>(initialTab)
  const [busyId, setBusyId] = useState<string | null>(null)
  const taskMut = useEntityMutations(taskEntity)
  const subMut = useEntityMutations(subtaskEntity)
  const noteMut = useEntityMutations(noteEntity)
  const toast = useToast()
  const today = toDateKey()

  const applyChecklist = async (tpl: ChecklistTemplate) => {
    setBusyId(tpl.id)
    const task = await taskMut.createRecord({
      title: tpl.title,
      description: tpl.description,
      dueDate: today,
      priority: 'normal',
      status: 'not_started',
      repeat: 'none',
      reminderOffset: 'none',
    })
    for (const item of tpl.items) {
      await subMut.createRecord({
        taskId: task.id,
        title: item,
        done: false,
        status: 'not_started',
        priority: 'normal',
        repeat: 'none',
      })
    }
    setBusyId(null)
    toast.push(`Created "${tpl.title}" with ${tpl.items.length} subtasks`)
    onCreated?.('task')
    onClose()
  }

  const applyNote = async (tpl: NoteTemplate) => {
    setBusyId(tpl.id)
    const doc = JSON.stringify(tpl.doc)
    await noteMut.createRecord({
      title: tpl.title,
      doc,
      body: docToPlainText(doc),
      pinned: false,
      favorite: false,
      archived: false,
    })
    setBusyId(null)
    toast.push(`Created note from "${tpl.title}" template`)
    onCreated?.('note')
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} labelledBy="tpl-title">
      <h2 id="tpl-title" style={{ marginBottom: 10 }}>
        Templates & Lists
      </h2>
      <div className="tabs" role="group" aria-label="Template type" style={{ marginBottom: 14 }}>
        <button type="button" className="tab" aria-pressed={tab === 'checklists'} onClick={() => setTab('checklists')}>
          Checklists
        </button>
        <button type="button" className="tab" aria-pressed={tab === 'notes'} onClick={() => setTab('notes')}>
          Note templates
        </button>
      </div>

      <div className="task-stack">
        {tab === 'checklists'
          ? CHECKLIST_TEMPLATES.map((tpl) => (
              <article className="task-card" key={tpl.id}>
                <div className="task-card-body">
                  <strong className="task-card-title">{tpl.title}</strong>
                  <small className="note">
                    {tpl.description} ({tpl.items.length} items)
                  </small>
                </div>
                <button
                  type="button"
                  className="btn sm create icon-only"
                  aria-label={`Use ${tpl.title} template`}
                  title={`Create ${tpl.title}`}
                  disabled={busyId === tpl.id}
                  onClick={() => void applyChecklist(tpl)}
                >
                  <Icon name="plus" size={16} strokeWidth={2.5} />
                </button>
              </article>
            ))
          : NOTE_TEMPLATES.map((tpl) => (
              <article className="task-card" key={tpl.id}>
                <div className="task-card-body">
                  <strong className="task-card-title">{tpl.title}</strong>
                  <small className="note">{tpl.description}</small>
                </div>
                <button
                  type="button"
                  className="btn sm create icon-only"
                  aria-label={`Use ${tpl.title} note template`}
                  title={`Create ${tpl.title}`}
                  disabled={busyId === tpl.id}
                  onClick={() => void applyNote(tpl)}
                >
                  <Icon name="plus" size={16} strokeWidth={2.5} />
                </button>
              </article>
            ))}
      </div>

      <div className="modal-actions">
        <button type="button" className="btn cancel" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  )
}
