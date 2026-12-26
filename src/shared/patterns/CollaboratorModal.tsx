import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '@/core/auth/AuthProvider'
import {
  findProfileByUsername,
  getMyProfile,
  inviteCollaborator,
  listRecordCollaborators,
  removeCollaborator,
  updateCollaborator,
  type CollaboratorRow,
  type UserProfile,
} from '@/core/collab/collabApi'
import { formatHandle, normalizeUsername, validateUsername, type CollabEntity, type CollabRole } from '@/domain/collab/rules'
import { AppSelect } from '@/shared/ui/AppSelect'
import { useConfirm } from '@/shared/ui/ConfirmDialog'
import { Icon } from '@/shared/ui/Icon'
import { Modal } from '@/shared/ui/Modal'
import { useToast } from '@/shared/ui/Toast'
import { UsernameSettings } from './UsernameSettings'

interface Props {
  open: boolean
  entity: CollabEntity
  recordId: string
  recordTitle: string
  recordSubtitle?: string
  onClose: () => void
}

/** Per-record collaborator & task-assignee modal with live username lookup and clear onboarding help. */
export function CollaboratorModal({ open, entity, recordId, recordTitle, recordSubtitle, onClose }: Props) {
  const auth = useAuth()
  const confirm = useConfirm()
  const toast = useToast()

  const [myProfile, setMyProfile] = useState<UserProfile | null | undefined>(undefined)
  const [rows, setRows] = useState<CollaboratorRow[]>([])
  const [username, setUsername] = useState('')
  const [lookup, setLookup] = useState<{ state: 'idle' | 'checking' | 'found' | 'missing' | 'invalid'; message?: string; profile?: UserProfile }>({
    state: 'idle',
  })
  const [role, setRole] = useState<CollabRole>('editor')
  const [isAssignee, setIsAssignee] = useState(entity === 'tasks')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    if (!open || !auth.configured || !auth.session) return
    setMyProfile(undefined)
    setError(null)
    const [p, list] = await Promise.all([getMyProfile(), listRecordCollaborators(recordId)])
    setMyProfile(p)
    setRows(list)
  }, [open, auth.configured, auth.session, recordId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Debounced live username check so users immediately know whether the account exists.
  useEffect(() => {
    const clean = normalizeUsername(username)
    if (!clean) {
      setLookup({ state: 'idle' })
      return
    }
    const invalid = validateUsername(clean)
    if (invalid) {
      setLookup({ state: 'invalid', message: invalid })
      return
    }
    let cancelled = false
    setLookup({ state: 'checking', message: `Checking @${clean}…` })
    const timer = window.setTimeout(() => {
      void findProfileByUsername(clean).then((found) => {
        if (cancelled) return
        if (!found) {
          setLookup({
            state: 'missing',
            message: `No Atlas user found with @${clean}. Ask them to claim this username in Settings → Data and account.`,
          })
        } else if (myProfile && found.user_id === myProfile.user_id) {
          setLookup({ state: 'invalid', message: 'That is your own username. Enter another user.' })
        } else {
          setLookup({ state: 'found', message: `Found ${formatHandle(found.username)}${found.display_name ? ` (${found.display_name})` : ''} — ready to invite.`, profile: found })
        }
      })
    }, 350)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [username, myProfile])

  const invite = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const clean = normalizeUsername(username)
    const invalid = validateUsername(clean)
    if (invalid) {
      setError(invalid)
      return
    }
    setBusy(true)
    const res = await inviteCollaborator({
      recordId,
      entity,
      username: clean,
      role,
      isAssignee: entity === 'tasks' ? isAssignee : false,
      title: recordTitle,
      subtitle: recordSubtitle,
    })
    setBusy(false)
    if (res.error) {
      setError(res.error)
      toast.push(res.error)
      return
    }
    if (res.row) {
      setRows((prev) => [...prev, res.row!])
      setUsername('')
      setLookup({ state: 'idle' })
      toast.push(`Invitation sent to ${formatHandle(res.row.profile?.username ?? clean)}`)
    }
  }

  const changeRole = async (row: CollaboratorRow, nextRole: CollabRole) => {
    const err = await updateCollaborator(row.id, { role: nextRole })
    if (err) return setError(err)
    setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, role: nextRole } : r)))
  }

  const toggleAssignee = async (row: CollaboratorRow) => {
    const next = !row.is_assignee
    const err = await updateCollaborator(row.id, { is_assignee: next })
    if (err) return setError(err)
    setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, is_assignee: next } : r)))
    toast.push(next ? 'Assigned task to collaborator' : 'Removed assignee')
  }

  const remove = async (row: CollaboratorRow) => {
    const name = formatHandle(row.profile?.username ?? 'collaborator')
    if (!(await confirm({ intent: 'delete', entity: 'collaborator', name }))) return
    const err = await removeCollaborator(row.id)
    if (err) return setError(err)
    setRows((prev) => prev.filter((r) => r.id !== row.id))
    toast.push(`Removed ${name}`)
  }

  const isTask = entity === 'tasks'

  return (
    <Modal open={open} onClose={onClose} labelledBy="collab-title">
      <h2 id="collab-title" style={{ marginBottom: 4 }}>
        {isTask ? 'Collaborators & Assignees' : 'Collaborators'}
      </h2>
      <p className="note" style={{ margin: '0 0 12px' }}>
        {recordTitle}
      </p>

      {!auth.configured || !auth.session ? (
        <p className="empty small">Sign in to your Atlas account to invite collaborators.</p>
      ) : myProfile === undefined ? (
        <p className="note">Checking your Atlas profile…</p>
      ) : myProfile === null ? (
        <div>
          <p className="collab-help">
            <strong>What is a username?</strong> It is your unique public handle on Atlas (like <code>@alex_dev</code>) so teammates can find
            and share notes, tasks, goals, and habits with you without exposing your email address. Set yours once below to start inviting
            others.
          </p>
          <UsernameSettings compact onSaved={(p) => setMyProfile(p)} />
        </div>
      ) : (
        <>
          <p className="collab-help">
            <strong>Your handle: {formatHandle(myProfile.username)}</strong> — Share this with teammates so they can invite you. To invite
            someone else, enter their Atlas username below (they can set one under <strong>Settings → Data and account</strong>).
          </p>

          <form onSubmit={(e) => void invite(e)} className="collab-invite">
            <div className="field" style={{ marginBottom: 8 }}>
              <label htmlFor="collab-user">Collaborator username</label>
              <input
                id="collab-user"
                placeholder="e.g. alex_dev"
                autoComplete="off"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value)
                  setError(null)
                }}
              />
              {lookup.state === 'checking' && <small className="note">{lookup.message}</small>}
              {lookup.state === 'found' && (
                <p className="collab-status-ok" role="status">
                  {lookup.message}
                </p>
              )}
              {(lookup.state === 'missing' || lookup.state === 'invalid') && (
                <span className="err" role="alert">
                  {lookup.message}
                </span>
              )}
            </div>
            <div className="collab-invite-row">
              <AppSelect
                variant="pill"
                ariaLabel="Collaborator role"
                value={role}
                options={[
                  { value: 'editor', label: 'Can edit' },
                  { value: 'viewer', label: 'View only' },
                ]}
                onChange={(v) => setRole(v as CollabRole)}
              />
              {isTask && (
                <label className="check" style={{ minHeight: 38 }}>
                  <input type="checkbox" checked={isAssignee} onChange={(e) => setIsAssignee(e.target.checked)} />
                  <span>Assignee</span>
                </label>
              )}
              <button type="submit" className="btn create sm" disabled={busy || !username.trim()}>
                <Icon name="plus" size={14} strokeWidth={2.5} />
                {busy ? 'Sending…' : 'Send invite'}
              </button>
            </div>
          </form>

          {error && (
            <p className="err" role="alert" style={{ marginTop: 8 }}>
              {error}
            </p>
          )}

          <div className="collab-list">
            {rows.length === 0 ? (
              <p className="empty small">No collaborators yet. Invite someone using their Atlas username.</p>
            ) : (
              rows.map((r) => (
                <div className="collab-row" key={r.id}>
                  <div className="collab-who">
                    <strong>{formatHandle(r.profile?.username ?? 'user')}</strong>
                    <div className="meta" style={{ marginTop: 2 }}>
                      <span className={r.status === 'accepted' ? 'chip p-low' : r.status === 'declined' ? 'chip p-urgent' : 'chip p-high'}>
                        {r.status}
                      </span>
                      {isTask && r.is_assignee && <span className="chip p-normal">Assigned</span>}
                    </div>
                  </div>
                  <div className="collab-controls">
                    <AppSelect
                      variant="ghost"
                      ariaLabel="Change role"
                      value={r.role}
                      options={[
                        { value: 'editor', label: 'Editor' },
                        { value: 'viewer', label: 'Viewer' },
                      ]}
                      onChange={(v) => void changeRole(r, v as CollabRole)}
                    />
                    {isTask && (
                      <button
                        type="button"
                        className={r.is_assignee ? 'btn sm create' : 'btn sm'}
                        onClick={() => void toggleAssignee(r)}
                      >
                        {r.is_assignee ? 'Assigned' : 'Assign'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn sm cancel icon-only"
                      aria-label={`Remove ${formatHandle(r.profile?.username ?? 'collaborator')}`}
                      title="Remove collaborator"
                      onClick={() => void remove(r)}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      <div className="modal-actions">
        <button type="button" className="btn cancel" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  )
}
