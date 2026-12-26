import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/core/auth/AuthProvider'
import { listMyPendingInvites, respondToInvite, type CollaboratorRow } from '@/core/collab/collabApi'
import { formatHandle } from '@/domain/collab/rules'
import { useToast } from '@/shared/ui/Toast'

/** Incoming collaboration and task-assignment invitations shown inside Alerts/Notifications. */
export function InvitesPanel() {
  const auth = useAuth()
  const toast = useToast()
  const [invites, setInvites] = useState<CollaboratorRow[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!auth.configured || !auth.session) return
    setInvites(await listMyPendingInvites())
  }, [auth.configured, auth.session])

  useEffect(() => {
    void load()
  }, [load])

  if (!auth.configured || !auth.session || invites.length === 0) return null

  const reply = async (inv: CollaboratorRow, status: 'accepted' | 'declined') => {
    setBusyId(inv.id)
    const err = await respondToInvite(inv.id, status)
    setBusyId(null)
    if (err) {
      toast.push(`Could not update invitation: ${err}`)
      return
    }
    setInvites((prev) => prev.filter((x) => x.id !== inv.id))
    toast.push(status === 'accepted' ? `Accepted — open ${inv.entity} to view it` : 'Invitation declined')
  }

  return (
    <section aria-label="Collaboration invitations" style={{ marginBottom: 20 }}>
      <h2>Collaboration invitations</h2>
      <div className="task-stack">
        {invites.map((inv) => (
          <article className="task-card" key={inv.id} style={{ flexWrap: 'wrap' }}>
            <div className="task-card-body">
              <strong className="task-card-title">{String(inv.record_snapshot?.title || `Shared ${inv.entity.slice(0, -1)}`)}</strong>
              <div className="meta">
                <span>From {formatHandle(inv.owner_profile?.username ?? 'user')}</span>
                <span className="chip p-normal">{inv.entity}</span>
                <span className="chip p-low">{inv.role === 'editor' ? 'Can edit' : 'View only'}</span>
                {inv.is_assignee && <span className="chip p-high">Assigned to you</span>}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn sm create" disabled={busyId === inv.id} onClick={() => void reply(inv, 'accepted')}>
                Accept
              </button>
              <button type="button" className="btn sm cancel" disabled={busyId === inv.id} onClick={() => void reply(inv, 'declined')}>
                Decline
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
