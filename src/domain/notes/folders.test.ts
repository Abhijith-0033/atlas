import { describe, expect, it } from 'vitest'
import { descendantIds, folderPath, noteInFolder } from './folders'

const f = [
  { id: 'a', name: 'Work' },
  { id: 'b', name: 'Ideas', parentId: 'a' },
  { id: 'c', name: 'Home' },
]

describe('folders', () => {
  it('builds paths and descendants', () => {
    expect(folderPath('b', f)).toBe('Work / Ideas')
    expect([...descendantIds('a', f)].sort()).toEqual(['a', 'b'])
  })
  it('filters notes, treating missing folders as unfiled', () => {
    expect(noteInFolder({ folderId: 'b' }, 'a', f)).toBe(true)
    expect(noteInFolder({ folderId: 'c' }, 'a', f)).toBe(false)
    expect(noteInFolder({ folderId: 'gone' }, 'none', f)).toBe(true)
    expect(noteInFolder({}, 'all', f)).toBe(true)
  })
  it('survives loops', () => {
    const loop = [
      { id: 'x', name: 'X', parentId: 'y' },
      { id: 'y', name: 'Y', parentId: 'x' },
    ]
    expect(folderPath('x', loop).length).toBeGreaterThan(0)
  })
})
