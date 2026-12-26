import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { APP_DEFAULTS } from '@/core/config/defaults'

interface ToastItem {
  id: number
  text: string
  undo?: () => void
}
interface ToastApi {
  push: (text: string, undo?: () => void) => void
}
const Ctx = createContext<ToastApi | null>(null)
let seq = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const dismiss = (id: number) => setItems((p) => p.filter((t) => t.id !== id))
  const push = useCallback((text: string, undo?: () => void) => {
    const id = ++seq
    setItems((p) => [...p.slice(-2), { id, text, undo }])
    setTimeout(() => dismiss(id), APP_DEFAULTS.toast.durationMs)
  }, [])
  const api = useMemo(() => ({ push }), [push])
  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div className="toast" key={t.id}>
            <span>{t.text}</span>
            {t.undo && (
              <button
                className="link"
                onClick={() => {
                  t.undo?.()
                  dismiss(t.id)
                }}
              >
                Undo
              </button>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export function useToast(): ToastApi {
  const c = useContext(Ctx)
  if (!c) throw new Error('useToast must be used inside <ToastProvider>')
  return c
}
