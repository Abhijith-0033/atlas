import { useRef } from 'react'
import { useEntityMutations, type EntityConfig } from '@/core/createEntityModule'
import { useConfirm } from '@/shared/ui/ConfirmDialog'
import { Modal } from '@/shared/ui/Modal'
import { EntityForm } from './EntityForm'

interface Props {
  cfg: EntityConfig | null
  defaults?: Record<string, unknown>
  onClose: () => void
  onCreated?: () => void
}

/** Reusable modal that opens the standard EntityForm for creating a record from anywhere (e.g. global + button). */
export function QuickCreateModal({ cfg, defaults, onClose, onCreated }: Props) {
  const dirtyRef = useRef(false)
  const confirm = useConfirm()
  if (!cfg) return null
  return <QuickCreateInner cfg={cfg} defaults={defaults} dirtyRef={dirtyRef} confirm={confirm} onClose={onClose} onCreated={onCreated} />
}

function QuickCreateInner({
  cfg,
  defaults,
  dirtyRef,
  confirm,
  onClose,
  onCreated,
}: {
  cfg: EntityConfig
  defaults?: Record<string, unknown>
  dirtyRef: React.MutableRefObject<boolean>
  confirm: ReturnType<typeof useConfirm>
  onClose: () => void
  onCreated?: () => void
}) {
  const m = useEntityMutations(cfg)
  const close = async () => {
    if (dirtyRef.current && !(await confirm({ intent: 'discardChanges', entity: cfg.singular }))) return
    dirtyRef.current = false
    onClose()
  }
  return (
    <Modal open onClose={() => void close()} labelledBy="sheet-title">
      <EntityForm
        cfg={cfg}
        defaults={defaults}
        onCancel={() => void close()}
        onDirtyChange={(d) => {
          dirtyRef.current = d
        }}
        onSubmit={async (v) => {
          const ok = await m.create(v)
          if (ok) {
            dirtyRef.current = false
            onCreated?.()
            onClose()
          }
          return ok
        }}
      />
    </Modal>
  )
}
