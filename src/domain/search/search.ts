type Rec = { id: string } & Record<string, unknown>

export type ResultKind = 'task' | 'subtask' | 'habit' | 'note' | 'folder' | 'goal' | 'milestone' | 'alert' | 'private'
export interface Result {
  id: string
  kind: ResultKind
  title: string
  detail: string
  page: string
  score: number
}
export interface PrivateNote {
  id: string
  title: string
  body: string
}
export interface SearchData {
  tasks: Rec[]
  subtasks: Rec[]
  habits: Rec[]
  notes: Rec[]
  folders: Rec[]
  goals: Rec[]
  milestones: Rec[]
  notifications: Rec[]
  /** Decrypted in memory only while the vault is unlocked. Never stored, never indexed on the server. */
  privateNotes?: PrivateNote[]
}

export const MIN_QUERY = 2
const text = (v: unknown) => (typeof v === 'string' ? v : '')

function score(title: string, body: string, tokens: string[]): number {
  const t = title.toLowerCase(),
    b = body.toLowerCase(),
    whole = tokens.join(' ')
  if (!tokens.every((k) => t.includes(k) || b.includes(k))) return 0 // every word must match somewhere
  if (t === whole) return 100
  if (t.startsWith(whole)) return 80
  if (tokens.every((k) => t.includes(k))) return 60
  return 30
}

/** Search across everything the user owns. Pure: callers decide which records (and whether private notes) to pass in. */
export function searchAll(d: SearchData, query: string, limit = 30): Result[] {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (query.trim().length < MIN_QUERY) return []
  const taskTitle = new Map(d.tasks.map((t) => [t.id, text(t.title)]))
  const goalTitle = new Map(d.goals.map((g) => [g.id, text(g.title)]))
  const out: (Result & { at: number })[] = []
  const add = (r: Rec, kind: ResultKind, title: string, body: string, detail: string, page: string) => {
    const s = score(title, body, tokens)
    if (s > 0) out.push({ id: r.id, kind, title, detail, page, score: s, at: Number(r.updatedAt ?? 0) })
  }
  for (const t of d.tasks) add(t, 'task', text(t.title), text(t.description), String(t.status ?? '').replace('_', ' '), 'tasks')
  for (const s of d.subtasks) add(s, 'subtask', text(s.title), '', `in ${taskTitle.get(String(s.taskId)) ?? 'a task'}`, 'tasks')
  for (const h of d.habits) add(h, 'habit', text(h.name), '', text(h.unit), 'habits')
  for (const n of d.notes) add(n, 'note', text(n.title), text(n.body), '', 'notes')
  for (const f of d.folders) add(f, 'folder', text(f.name), '', '', 'notes')
  for (const g of d.goals) add(g, 'goal', text(g.title), text(g.description), text(g.status), 'goals')
  for (const m of d.milestones) add(m, 'milestone', text(m.title), '', `in ${goalTitle.get(String(m.goalId)) ?? 'a goal'}`, 'goals')
  for (const a of d.notifications) add(a, 'alert', text(a.title), text(a.body), '', 'notifications')
  for (const p of d.privateNotes ?? []) add({ id: p.id }, 'private', p.title, p.body, 'unlocked', 'notes')
  return out
    .sort((a, b) => b.score - a.score || b.at - a.at)
    .slice(0, limit)
    .map((r) => ({ id: r.id, kind: r.kind, title: r.title, detail: r.detail, page: r.page, score: r.score }))
}

/** "task: call the bank", "+ call the bank" or "note: ideas" create something without leaving the palette. */
export function parseQuickAdd(query: string): { kind: 'task' | 'note'; title: string } | null {
  const m = /^\s*(?:(task|note)\s*:|(\+))\s*(.+?)\s*$/i.exec(query)
  if (!m || !m[3]) return null
  return { kind: m[1]?.toLowerCase() === 'note' ? 'note' : 'task', title: m[3] }
}
