export interface KeyLike {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  shiftKey: boolean
}
export interface TargetLike {
  tagName?: string
  isContentEditable?: boolean
}

export const isModK = (e: KeyLike) => (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k'

/** Plain-key shortcuts must never fire while someone is typing. */
export const isTypingTarget = (t: TargetLike | null) =>
  !!t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName ?? '') || !!t.isContentEditable)

export interface SeqState {
  pending: string | null
  at: number
}
interface SeqOptions {
  prefix: string
  timeoutMs: number
  targets: Record<string, string>
}

/** Two-key sequences like "g t": press the prefix, then a target key within the timeout. */
export function stepSequence(state: SeqState, key: string, now: number, o: SeqOptions): { state: SeqState; action: string | null } {
  if (state.pending === o.prefix && now - state.at <= o.timeoutMs)
    return { state: { pending: null, at: now }, action: o.targets[key] ?? null }
  return { state: { pending: key === o.prefix ? key : null, at: now }, action: null }
}
