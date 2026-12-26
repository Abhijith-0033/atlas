import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useT } from '@/shared/hooks/useT'
import { Modal } from './Modal'

export type ConfirmIntent =
  | 'edit'
  | 'delete'
  | 'restore'
  | 'permanentDelete'
  | 'discardChanges'
  | 'bulk'
  | 'signOut'
  | 'reset'
  | 'revokeSessions'
  | 'importBackup'
  | 'turnOff'
  | 'bulkEdit'
export interface ConfirmRequest {
  intent: ConfirmIntent
  entity: string
  name?: string
  count?: number
}
type Tone = 'neutral' | 'warn' | 'danger'

const COPY: Record<
  ConfirmIntent,
  { tone: Tone; title: (r: ConfirmRequest) => string; body: (r: ConfirmRequest) => string; action: string }
> = {
  edit: {
    tone: 'warn',
    title: (r) => `Save changes to this ${r.entity}?`,
    body: (r) => `${r.name ?? 'This record'} will be updated and the previous version replaced.`,
    action: 'Save changes',
  },
  delete: {
    tone: 'danger',
    title: (r) => `Delete this ${r.entity}?`,
    body: (r) => `${r.name ?? 'This record'} moves to Trash. You can restore it from there.`,
    action: 'Delete',
  },
  restore: {
    tone: 'warn',
    title: (r) => `Restore this ${r.entity}?`,
    body: (r) => `${r.name ?? 'This record'} returns to your active list.`,
    action: 'Restore',
  },
  permanentDelete: {
    tone: 'danger',
    title: (r) => `Permanently delete this ${r.entity}?`,
    body: () => 'This cannot be undone. Type the name below to confirm.',
    action: 'Delete permanently',
  },
  discardChanges: {
    tone: 'warn',
    title: () => 'Discard unsaved changes?',
    body: () => 'What you entered will be lost.',
    action: 'Discard',
  },
  signOut: {
    tone: 'warn',
    title: () => 'Sign out with unsynced changes?',
    body: (r) => `${r.count ?? 0} changes have not reached the server and will be removed from this device.`,
    action: 'Sign out anyway',
  },
  reset: {
    tone: 'warn',
    title: () => 'Reset all settings?',
    body: () => 'Every preference returns to its default on all your devices. Your notes, tasks and habits are not affected.',
    action: 'Reset settings',
  },
  revokeSessions: {
    tone: 'warn',
    title: (r) => (r.name === 'all' ? 'Sign out everywhere?' : 'Sign out of other devices?'),
    body: (r) =>
      r.name === 'all'
        ? 'You will be signed out here too, and every device will need to sign in again.'
        : 'Other devices will need to sign in again. This device stays signed in.',
    action: 'Sign out',
  },
  importBackup: {
    tone: 'warn',
    title: (r) => `Restore ${r.count ?? 0} records?`,
    body: () =>
      'Only records that are missing here are added. Nothing already on this device is changed, and restored records sync to your account.',
    action: 'Restore',
  },
  turnOff: { tone: 'warn', title: (r) => `Turn off ${r.entity}?`, body: () => 'You can turn it on again later.', action: 'Turn off' },
  bulkEdit: {
    tone: 'warn',
    title: (r) => `Update ${r.count ?? 0} ${r.entity}?`,
    body: (r) => `${r.name ?? 'Each one'} will be saved with the change, replacing the previous version.`,
    action: 'Update all',
  },
  bulk: {
    tone: 'danger',
    title: (r) => `Delete ${r.count ?? 0} ${r.entity}?`,
    body: () => 'They move to Trash. You can restore them from there.',
    action: 'Delete all',
  },
}

type Confirm = (r: ConfirmRequest) => Promise<boolean>
const Ctx = createContext<Confirm | null>(null)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const t = useT()
  const [state, setState] = useState<{ req: ConfirmRequest; resolve: (v: boolean) => void } | null>(null)
  const [typed, setTyped] = useState('')
  const confirm = useCallback<Confirm>(
    (req) =>
      new Promise((resolve) => {
        setTyped('')
        setState({ req, resolve })
      }),
    [],
  )
  const close = (v: boolean) => {
    state?.resolve(v)
    setState(null)
  }
  const copy = state ? COPY[state.req.intent] : null
  const needsTyping = state?.req.intent === 'permanentDelete' && !!state.req.name
  const blocked = needsTyping && typed.trim() !== state?.req.name
  const value = useMemo(() => confirm, [confirm])
  return (
    <Ctx.Provider value={value}>
      {children}
      <Modal open={!!state} onClose={() => close(false)} role="alertdialog" tone={copy?.tone} labelledBy="confirm-title">
        {state && copy && (
          <>
            <h2 id="confirm-title">{copy.title(state.req)}</h2>
            <p>{copy.body(state.req)}</p>
            {needsTyping && (
              <div className="field">
                <label htmlFor="confirm-type">Type “{state.req.name}”</label>
                <input id="confirm-type" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
              </div>
            )}
            <div className="modal-actions">
              <button className="btn cancel" autoFocus onClick={() => close(false)}>
                {t('common.cancel')}
              </button>
              <button className={`btn ${copy.tone === 'danger' ? 'danger' : 'warn'}`} disabled={blocked} onClick={() => close(true)}>
                {copy.action}
              </button>
            </div>
          </>
        )}
      </Modal>
    </Ctx.Provider>
  )
}

export function useConfirm(): Confirm {
  const c = useContext(Ctx)
  if (!c) throw new Error('useConfirm must be used inside <ConfirmProvider>')
  return c
}
