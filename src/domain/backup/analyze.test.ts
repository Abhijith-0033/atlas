import { describe, expect, it } from 'vitest'
import { analyzeBackup } from './analyze'

const base = { version: 1, createdAt: 1, updatedAt: 1, deletedAt: null }
const task = (id: string, o: Record<string, unknown> = {}) => ({
  id,
  ...base,
  title: `Task ${id}`,
  priority: 'normal',
  status: 'not_started',
  repeat: 'none',
  ...o,
})
const file = (tables: Record<string, unknown[]>) => ({ app: 'atlas', version: 1, tables })

describe('analyzeBackup', () => {
  it('rejects files that are not Atlas backups', () => {
    expect(analyzeBackup({ hello: 1 }, {}).ok).toBe(false)
    expect(analyzeBackup('nope', {}).problems[0]).toMatch(/not an Atlas backup/)
  })
  it('adds missing records and never overwrites existing ones', () => {
    const a = analyzeBackup(file({ tasks: [task('a'), task('b'), task('a')] }), { tasks: new Set(['b']) })
    expect(a.tables[0]).toMatchObject({ key: 'tasks', present: 2, invalid: 0 }) // b exists here; the second a duplicates the first
    expect(a.tables[0]!.add.map((r) => r.id)).toEqual(['a'])
    expect(a.totalAdd).toBe(1)
  })
  it('drops invalid records and unknown tables, and keeps only known fields', () => {
    const a = analyzeBackup(
      file({
        tasks: [task('ok', { evil: '<script>' }), task('bad', { title: '' }), { id: 'x' }],
        widgets: [{ id: 1 }],
        settings: [{ key: 'app' }],
      }),
      {},
    )
    expect(a.tables[0]!.invalid).toBe(2)
    expect(a.tables[0]!.add[0]).not.toHaveProperty('evil')
    expect(a.problems.join(' ')).toMatch(/unknown table: widgets/)
    expect(a.problems.join(' ')).not.toMatch(/settings/)
  })
  it('skips private notes that belong to a different vault', () => {
    const vault = { id: 'v-file', ...base, label: 'Vault', data: '{}' }
    const note = { id: 'p1', ...base, label: 'Private note', cipher: 'AAAA' }
    const different = analyzeBackup(file({ vault: [vault], vaultNotes: [note] }), { vault: new Set(['v-local']) })
    expect(different.tables).toEqual([])
    expect(different.problems[0]).toMatch(/different vault/)
    const fresh = analyzeBackup(file({ vault: [vault], vaultNotes: [note] }), {})
    expect(fresh.tables.map((t) => [t.key, t.add.length])).toEqual([
      ['vault', 1],
      ['vaultNotes', 1],
    ])
  })
  it('skips private notes that arrive without their vault', () => {
    const a = analyzeBackup(file({ vaultNotes: [{ id: 'p1', ...base, label: 'x', cipher: 'AAAA' }] }), {})
    expect(a.tables).toEqual([])
    expect(a.problems[0]).toMatch(/not the vault/)
  })
})
