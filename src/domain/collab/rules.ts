/** Pure domain helpers for collaboration usernames, roles, and task assignees. */

export type CollabEntity = 'tasks' | 'notes' | 'goals' | 'habits'
export type CollabRole = 'editor' | 'viewer'
export type CollabStatus = 'pending' | 'accepted' | 'declined'

const USERNAME_RE = /^[a-z0-9_]{3,24}$/

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase()
}

export function validateUsername(raw: string): string | null {
  const u = normalizeUsername(raw)
  if (!u) return 'Username is required'
  if (u.length < 3) return 'Use at least 3 characters'
  if (u.length > 24) return 'Use at most 24 characters'
  if (!USERNAME_RE.test(u)) return 'Use only lowercase letters, numbers, and underscores'
  return null
}

export function formatHandle(username: string): string {
  const u = normalizeUsername(username)
  return u ? `@${u}` : ''
}

export function canEditSharedRecord(role: CollabRole, entity: CollabEntity, isAssignee: boolean): boolean {
  if (role === 'editor') return true
  return entity === 'tasks' && isAssignee
}

export function canSeeSharedRecord(status: CollabStatus, entity: CollabEntity, role: CollabRole, isAssignee: boolean): boolean {
  if (status !== 'accepted') return false
  if (entity === 'tasks') return isAssignee || role === 'editor'
  return true
}
