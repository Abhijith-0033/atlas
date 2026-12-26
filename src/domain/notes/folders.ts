export interface FolderLike {
  id: string
  name?: unknown
  parentId?: unknown
}
export type FolderFilter = 'all' | 'none' | string

const parentOf = (f: FolderLike) => (typeof f.parentId === 'string' && f.parentId ? f.parentId : null)

/** "Work / Ideas". Stops on loops so bad data cannot hang the UI. */
export function folderPath(id: string, folders: FolderLike[]): string {
  const byId = new Map(folders.map((f) => [f.id, f]))
  const parts: string[] = []
  for (let cur = byId.get(id), n = 0; cur && n < 50; cur = byId.get(parentOf(cur) ?? ''), n++) parts.unshift(String(cur.name ?? ''))
  return parts.join(' / ')
}

export function descendantIds(rootId: string, folders: FolderLike[]): Set<string> {
  const out = new Set([rootId])
  for (let grew = true; grew;) {
    grew = false
    for (const f of folders) {
      const p = parentOf(f)
      if (p && out.has(p) && !out.has(f.id)) {
        out.add(f.id)
        grew = true
      }
    }
  }
  return out
}

export function noteInFolder(note: Record<string, unknown>, filter: FolderFilter, folders: FolderLike[]): boolean {
  const id = typeof note.folderId === 'string' && folders.some((f) => f.id === note.folderId) ? note.folderId : null // deleted folders count as unfiled
  if (filter === 'all') return true
  if (filter === 'none') return id === null
  return id !== null && descendantIds(filter, folders).has(id)
}

export const folderOptions = (folders: FolderLike[]) =>
  folders.map((f) => ({ id: f.id, label: folderPath(f.id, folders) })).sort((a, b) => a.label.localeCompare(b.label))
