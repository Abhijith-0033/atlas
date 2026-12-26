import { useEffect, useState } from 'react'
import { getRecord } from '@/core/queries'
import type { Entity } from '@/core/db'
import type { EntityKey } from '@/core/createEntityModule'
import { diffFields, fetchRemote, keepMine, useConflicts, takeServerVersion, type FieldDiff, type Remote } from '@/core/sync/conflicts'
import { useConfirm } from '@/shared/ui/ConfirmDialog'

const MASKED: Record<string, string[]> = { vault: ['data'], vaultNotes: ['cipher'] }

function Card({ recordId, entity }: { recordId: string; entity: EntityKey }) {
  const confirm = useConfirm()
  const [state, setState] = useState<{ local: Entity | null; remote: Remote | null; diff: FieldDiff[] } | 'error' | null>(null)
  useEffect(() => {
    let live = true
    void (async () => {
      try {
        const [local, remote] = await Promise.all([getRecord(entity, recordId), fetchRemote(recordId)])
        if (live) setState({ local: local ?? null, remote, diff: local ? diffFields(local, remote?.data ?? null, MASKED[entity]) : [] })
      } catch {
        if (live) setState('error')
      }
    })()
    return () => {
      live = false
    }
  }, [recordId, entity])
  if (state === null) return <div className="callout">Loading the other version…</div>
  if (state === 'error') return <div className="callout">Could not load the other version. Check your connection and reopen Settings.</div>
  const name = String(state.local?.title ?? state.local?.name ?? state.local?.label ?? recordId)
  const resolve = async (fn: () => Promise<void>) => {
    if (await confirm({ intent: 'edit', entity: entity.replace(/s$/, ''), name })) await fn()
  }
  return (
    <div className="callout warn">
      <strong>
        {entity.replace(/s$/, '')}: {name}
      </strong>
      <span>
        {state.remote ? 'This was changed on another device while you were offline.' : 'This was permanently deleted on another device.'}
      </span>
      {state.diff.length > 0 ? (
        <table className="diff">
          <thead>
            <tr>
              <th>Field</th>
              <th>Your device</th>
              <th>Other version</th>
            </tr>
          </thead>
          <tbody>
            {state.diff.map((d) => (
              <tr key={d.field}>
                <th scope="row">{d.field}</th>
                <td>{d.mine}</td>
                <td>{d.theirs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <span>The content is the same; only the version numbers differ.</span>
      )}
      <div className="bar" style={{ margin: 0 }}>
        <button className="btn primary" onClick={() => void resolve(() => keepMine(recordId, entity))}>
          {state.remote ? 'Keep my version' : 'Keep it (restore)'}
        </button>
        <button className="btn" onClick={() => void resolve(() => takeServerVersion(recordId, entity))}>
          {state.remote ? 'Use the other version' : 'Delete it here too'}
        </button>
      </div>
    </div>
  )
}

/** Shows only when sync found changes made on two devices. Nothing is overwritten until you choose. */
export function ConflictsPanel() {
  const conflicts = useConflicts()
  if (conflicts.length === 0) return null
  return (
    <div>
      <h2>Changes that need your review</h2>
      <p className="note">
        These edits could not be synced because the same item changed elsewhere. Your edits are safe on this device until you decide.
      </p>
      {conflicts.map((c) => (
        <Card key={c.recordId} {...c} />
      ))}
    </div>
  )
}
