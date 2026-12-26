import { useRecords } from '@/core/queries'
import { useEntityMutations } from '@/core/createEntityModule'
import { useNav } from '@/app/nav'
import { EntityPage, type EntityView } from '@/shared/patterns/EntityPage'
import { InvitesPanel } from '@/shared/patterns/InvitesPanel'
import { Icon } from '@/shared/ui/Icon'
import { notificationEntity } from '@/domain/entities'

const views: EntityView[] = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'unread', label: 'Unread', test: (r) => !r.read },
  { id: 'task', label: 'Tasks', test: (r) => r.category === 'task' },
  { id: 'habit', label: 'Habits', test: (r) => r.category === 'habit' },
  { id: 'system', label: 'System', test: (r) => r.category === 'system' },
]

export function NotificationsPage() {
  const m = useEntityMutations(notificationEntity)
  const nav = useNav()
  const all = useRecords('notifications')
  const unread = all.filter((n) => !n.read)
  return (
    <>
      <InvitesPanel />
      <EntityPage
        cfg={notificationEntity}
        views={views}
        toolbar={
          <>
            <button
              type="button"
              className="btn create icon-only"
              aria-label="Mark all read"
              title="Mark all read"
              disabled={unread.length === 0}
              onClick={() => unread.forEach((n) => void m.quickSet(n, true))}
            >
              <Icon name="check" size={18} strokeWidth={2.4} />
            </button>
            <button
              type="button"
              className="btn cancel icon-only"
              aria-label="Clear all"
              title="Clear all"
              disabled={all.length === 0}
              onClick={() => void m.bulkRemove(all)}
            >
              <Icon name="trash" size={18} />
            </button>
          </>
        }
        rowLead={(n) => (
          <button
            className="dot"
            data-unread={!n.read}
            aria-label={n.read ? 'Mark as unread' : 'Mark as read'}
            onClick={() => void m.quickSet(n, !n.read)}
          />
        )}
        rowDetail={(n) =>
          n.targetKey ? (
            <div className="subtasks">
              <button className="link" onClick={() => nav.go(String(n.targetKey))}>
                Open {String(n.targetKey)}
              </button>
            </div>
          ) : null
        }
      />
    </>
  )
}
