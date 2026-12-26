import { describe, expect, it } from 'vitest'
import { diffFields } from './conflicts'

describe('diffFields', () => {
  it('lists only meaningful differences', () => {
    const d = diffFields(
      { id: 'a', version: 2, title: 'Pay rent', dueDate: '2026-12-10', status: 'completed' },
      { id: 'a', version: 3, title: 'Pay rent', dueDate: '2026-12-12', status: 'completed' },
    )
    expect(d).toEqual([{ field: 'dueDate', mine: '2026-12-10', theirs: '2026-12-12' }])
  })
  it('never shows encrypted content and handles a missing server copy', () => {
    expect(diffFields({ cipher: 'AAA' }, { cipher: 'BBB' }, ['cipher'])).toEqual([
      { field: 'cipher', mine: '(encrypted)', theirs: '(encrypted)' },
    ])
    expect(diffFields({ title: 'x', deletedAt: 5 }, null).map((x) => x.field)).toEqual(['title', 'deletedAt'])
  })
})
