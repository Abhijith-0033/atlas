/** Private folders live inside the encrypted note, so the server never sees a folder name. */
export interface PlainPrivate {
  title: string
  body: string
  folder?: string
  /** Rich content as a ProseMirror JSON string. `body` stays as its plain-text mirror for lists and search. */
  doc?: string
}
export type PrivateFilter = 'all' | 'none' | string

export const cleanFolder = (s: string | undefined): string | undefined => (s ?? '').trim().slice(0, 60) || undefined

export function folderCounts(notes: { folder?: string }[]): { name: string; count: number }[] {
  const m = new Map<string, number>()
  for (const n of notes) if (n.folder) m.set(n.folder, (m.get(n.folder) ?? 0) + 1)
  return [...m].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name))
}

export const inPrivateFolder = (n: { folder?: string }, filter: PrivateFilter): boolean =>
  filter === 'all' || (filter === 'none' ? !n.folder : n.folder === filter)

/** Returns the note with its folder renamed, or the same note when it is not in that folder. Renaming to empty moves it out. */
export function renameFolder<T extends { folder?: string }>(n: T, from: string, to: string | undefined): T {
  return n.folder === from ? { ...n, folder: cleanFolder(to) } : n
}
