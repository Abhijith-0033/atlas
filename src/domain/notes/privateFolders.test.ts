import { describe, expect, it } from 'vitest'
import { cleanFolder, folderCounts, inPrivateFolder, renameFolder } from './privateFolders'

const notes = [{ folder: 'Finance' }, { folder: 'Finance' }, { folder: 'Health' }, {}]

describe('private folders', () => {
  it('counts folders alphabetically and ignores unfiled notes', () => {
    expect(folderCounts(notes)).toEqual([
      { name: 'Finance', count: 2 },
      { name: 'Health', count: 1 },
    ])
  })
  it('filters by folder, unfiled or all', () => {
    expect(notes.filter((n) => inPrivateFolder(n, 'Finance'))).toHaveLength(2)
    expect(notes.filter((n) => inPrivateFolder(n, 'none'))).toHaveLength(1)
    expect(notes.filter((n) => inPrivateFolder(n, 'all'))).toHaveLength(4)
  })
  it('renames only matching notes and can clear a folder', () => {
    expect(renameFolder({ folder: 'Finance' }, 'Finance', ' Money ')).toEqual({ folder: 'Money' })
    expect(renameFolder({ folder: 'Health' }, 'Finance', 'Money')).toEqual({ folder: 'Health' })
    expect(renameFolder({ folder: 'Finance' }, 'Finance', '  ').folder).toBeUndefined()
  })
  it('trims and limits names', () => {
    expect(cleanFolder('  Taxes ')).toBe('Taxes')
    expect(cleanFolder('x'.repeat(100))).toHaveLength(60)
    expect(cleanFolder(undefined)).toBeUndefined()
  })
})
