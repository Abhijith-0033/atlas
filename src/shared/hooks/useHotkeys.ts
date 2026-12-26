import { useEffect, useRef } from 'react'
import { isModK, isTypingTarget, stepSequence, type SeqState } from '@/shared/lib/hotkeys'

interface Handlers {
  onPalette: () => void
  onHelp: () => void
  /** Called with the target for "g" + key sequences, for example a page key. */
  onGo: (target: string) => void
  targets: Record<string, string>
}

/** Global keyboard shortcuts. Plain keys are ignored while typing or while a dialog is open; Ctrl/Cmd+K always works. */
export function useHotkeys(h: Handlers) {
  const ref = useRef(h)
  ref.current = h
  useEffect(() => {
    let seq: SeqState = { pending: null, at: 0 }
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      if (isModK(e)) {
        e.preventDefault()
        ref.current.onPalette()
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target as HTMLElement | null) || document.querySelector('dialog[open]'))
        return
      if (e.key === '/') {
        e.preventDefault()
        ref.current.onPalette()
        return
      }
      if (e.key === '?') {
        e.preventDefault()
        ref.current.onHelp()
        return
      }
      const r = stepSequence(seq, e.key.toLowerCase(), Date.now(), { prefix: 'g', timeoutMs: 1200, targets: ref.current.targets })
      seq = r.state
      if (r.action) ref.current.onGo(r.action)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
}
