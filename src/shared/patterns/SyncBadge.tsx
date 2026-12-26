import type { SyncStatus } from '@/core/sync/useSync'

interface Props {
  configured: boolean
  status: SyncStatus
  pending: number
  conflicts: number
  onRetry: () => void
  onReview?: () => void
}

export function SyncBadge({ configured, status, pending, conflicts, onRetry, onReview }: Props) {
  let text = 'All changes saved'
  if (!configured) text = 'Saved on this device only'
  else if (conflicts > 0) text = `${conflicts} ${conflicts === 1 ? 'change needs' : 'changes need'} review`
  else if (status === 'offline') text = `Offline${pending ? `, ${pending} waiting` : ''}`
  else if (status === 'syncing') text = 'Syncing'
  else if (status === 'error') text = 'Sync failed'
  else if (pending > 0) text = `${pending} waiting to sync`
  return (
    <div className="sync" role="status" aria-live="polite">
      <span>{text}</span>
      {conflicts > 0 && onReview && (
        <button className="link" onClick={onReview}>
          Review
        </button>
      )}
      {status === 'error' && (
        <button className="link" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  )
}
