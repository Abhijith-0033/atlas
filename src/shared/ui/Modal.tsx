import { useEffect, useRef, type ReactNode } from 'react'

interface ModalProps {
  open: boolean
  onClose: () => void
  role?: 'dialog' | 'alertdialog'
  tone?: 'neutral' | 'warn' | 'danger'
  labelledBy: string
  children: ReactNode
}

/** The only modal primitive. ConfirmDialog and form sheets both render through it (native <dialog>: focus trap + Esc). */
export function Modal({ open, onClose, role = 'dialog', tone = 'neutral', labelledBy, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className={`modal tone-${tone}`}
      role={role}
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      {open && <div className="modal-body">{children}</div>}
    </dialog>
  )
}
