import { supabase } from '@/core/adapters/supabase'
import { normalizeUsername, validateUsername, type CollabEntity, type CollabRole, type CollabStatus } from '@/domain/collab/rules'

export interface UserProfile {
  user_id: string
  username: string
  display_name: string
}

export interface CollaboratorRow {
  id: string
  record_id: string
  entity: CollabEntity
  owner_id: string
  collaborator_id: string
  role: CollabRole
  status: CollabStatus
  is_assignee: boolean
  record_snapshot: { title?: string; subtitle?: string }
  created_at: string
  updated_at: string
  profile?: UserProfile
  owner_profile?: UserProfile
}

export interface SharedRecord {
  collab: CollaboratorRow
  data: Record<string, unknown>
  version: number
  updated_at: number
}

async function currentUserId(): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getUser()
  return data.user?.id ?? null
}

export async function getMyProfile(): Promise<UserProfile | null> {
  if (!supabase) return null
  const uid = await currentUserId()
  if (!uid) return null
  const { data, error } = await supabase.from('profiles').select('user_id,username,display_name').eq('user_id', uid).maybeSingle()
  if (error) return null
  return data as UserProfile | null
}

export async function saveMyProfile(rawUsername: string, displayName: string): Promise<{ profile?: UserProfile; error?: string }> {
  if (!supabase) return { error: 'Cloud sync is not configured.' }
  const problem = validateUsername(rawUsername)
  if (problem) return { error: problem }
  const uid = await currentUserId()
  if (!uid) return { error: 'Please sign in first.' }
  const username = normalizeUsername(rawUsername)
  const { data, error } = await supabase
    .from('profiles')
    .upsert({ user_id: uid, username, display_name: displayName.trim().slice(0, 60), updated_at: new Date().toISOString() })
    .select('user_id,username,display_name')
    .single()
  if (error) {
    if (/unique|duplicate/i.test(error.message)) return { error: 'That username is already taken.' }
    return { error: error.message }
  }
  return { profile: data as UserProfile }
}

export async function findProfileByUsername(rawUsername: string): Promise<UserProfile | null> {
  if (!supabase) return null
  const username = normalizeUsername(rawUsername)
  if (!username) return null
  const { data, error } = await supabase.from('profiles').select('user_id,username,display_name').eq('username', username).maybeSingle()
  if (error || !data) return null
  return data as UserProfile
}

async function loadProfilesMap(ids: string[]): Promise<Map<string, UserProfile>> {
  const unique = [...new Set(ids.filter(Boolean))]
  const map = new Map<string, UserProfile>()
  if (!supabase || unique.length === 0) return map
  const { data } = await supabase.from('profiles').select('user_id,username,display_name').in('user_id', unique)
  for (const row of (data ?? []) as UserProfile[]) map.set(row.user_id, row)
  return map
}

export async function listRecordCollaborators(recordId: string): Promise<CollaboratorRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase.from('record_collaborators').select('*').eq('record_id', recordId).order('created_at')
  if (error || !data) return []
  const rows = data as CollaboratorRow[]
  const profiles = await loadProfilesMap(rows.map((r) => r.collaborator_id))
  return rows.map((r) => ({ ...r, profile: profiles.get(r.collaborator_id) }))
}

export async function inviteCollaborator(input: {
  recordId: string
  entity: CollabEntity
  username: string
  role: CollabRole
  isAssignee: boolean
  title: string
  subtitle?: string
}): Promise<{ row?: CollaboratorRow; error?: string }> {
  if (!supabase) return { error: 'Cloud sync is not configured.' }
  const uid = await currentUserId()
  if (!uid) return { error: 'Please sign in first.' }
  const myProfile = await getMyProfile()
  if (!myProfile) return { error: 'Set your own @username first before inviting others.' }
  const problem = validateUsername(input.username)
  if (problem) return { error: problem }
  const target = await findProfileByUsername(input.username)
  if (!target) return { error: `No Atlas user found with @${normalizeUsername(input.username)}.` }
  if (target.user_id === uid) return { error: 'You cannot invite yourself as a collaborator.' }

  const { data, error } = await supabase
    .from('record_collaborators')
    .insert({
      record_id: input.recordId,
      entity: input.entity,
      owner_id: uid,
      collaborator_id: target.user_id,
      role: input.role,
      status: 'pending',
      is_assignee: input.entity === 'tasks' ? input.isAssignee : false,
      record_snapshot: { title: input.title, subtitle: input.subtitle ?? '' },
    })
    .select('*')
    .single()
  if (error) {
    if (/unique|duplicate/i.test(error.message)) return { error: `@${target.username} is already invited.` }
    return { error: error.message }
  }
  return { row: { ...(data as CollaboratorRow), profile: target } }
}

export async function updateCollaborator(
  id: string,
  patch: Partial<Pick<CollaboratorRow, 'role' | 'is_assignee'>>,
): Promise<string | null> {
  if (!supabase) return 'Cloud sync is not configured.'
  const { error } = await supabase.from('record_collaborators').update(patch).eq('id', id)
  return error ? error.message : null
}

export async function removeCollaborator(id: string): Promise<string | null> {
  if (!supabase) return 'Cloud sync is not configured.'
  const { error } = await supabase.from('record_collaborators').delete().eq('id', id)
  return error ? error.message : null
}

export async function listMyPendingInvites(): Promise<CollaboratorRow[]> {
  if (!supabase) return []
  const uid = await currentUserId()
  if (!uid) return []
  const { data, error } = await supabase
    .from('record_collaborators')
    .select('*')
    .eq('collaborator_id', uid)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
  if (error || !data) return []
  const rows = data as CollaboratorRow[]
  const owners = await loadProfilesMap(rows.map((r) => r.owner_id))
  return rows.map((r) => ({ ...r, owner_profile: owners.get(r.owner_id) }))
}

export async function respondToInvite(id: string, status: 'accepted' | 'declined'): Promise<string | null> {
  if (!supabase) return 'Cloud sync is not configured.'
  const { error } = await supabase.from('record_collaborators').update({ status }).eq('id', id)
  return error ? error.message : null
}

export async function listSharedWithMe(entity: CollabEntity): Promise<SharedRecord[]> {
  if (!supabase) return []
  const uid = await currentUserId()
  if (!uid) return []
  const { data: collabs, error } = await supabase
    .from('record_collaborators')
    .select('*')
    .eq('collaborator_id', uid)
    .eq('entity', entity)
    .eq('status', 'accepted')
    .order('updated_at', { ascending: false })
  if (error || !collabs || collabs.length === 0) return []
  const rows = collabs as CollaboratorRow[]
  const owners = await loadProfilesMap(rows.map((r) => r.owner_id))
  const recordIds = rows.map((r) => r.record_id)
  const { data: recs } = await supabase.from('records').select('id,data,version,updated_at').in('id', recordIds)
  const byId = new Map<string, { data: Record<string, unknown>; version: number; updated_at: number }>()
  for (const rec of (recs ?? []) as { id: string; data: Record<string, unknown>; version: number; updated_at: number }[]) {
    byId.set(rec.id, rec)
  }
  const out: SharedRecord[] = []
  for (const row of rows) {
    const rec = byId.get(row.record_id)
    if (!rec) continue
    out.push({
      collab: { ...row, owner_profile: owners.get(row.owner_id) },
      data: rec.data,
      version: rec.version,
      updated_at: rec.updated_at,
    })
  }
  return out
}

export async function updateSharedRecord(
  recordId: string,
  prev: { data: Record<string, unknown>; version: number },
  patch: Record<string, unknown>,
): Promise<{ updated?: { data: Record<string, unknown>; version: number; updated_at: number }; error?: string }> {
  if (!supabase) return { error: 'Cloud sync is not configured.' }
  const now = Date.now()
  const nextVersion = prev.version + 1
  const nextData = { ...prev.data, ...patch, version: nextVersion, updatedAt: now }
  const { error } = await supabase
    .from('records')
    .update({ data: nextData, version: nextVersion, updated_at: now })
    .eq('id', recordId)
  if (error) return { error: error.message }
  return { updated: { data: nextData, version: nextVersion, updated_at: now } }
}
