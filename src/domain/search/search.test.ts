import { describe, expect, it } from 'vitest'
import { parseQuickAdd, searchAll, type SearchData } from './search'

const r = (id: string, o: Record<string, unknown> = {}) => ({ id, updatedAt: 1, ...o })
const data: SearchData = {
  tasks: [
    r('t1', { title: 'Pay electricity bill', status: 'not_started' }),
    r('t2', { title: 'Call plumber', description: 'about the electricity meter', updatedAt: 5 }),
  ],
  subtasks: [r('s1', { title: 'Find the bill', taskId: 't1' })],
  habits: [r('h1', { name: 'Read' })],
  notes: [r('n1', { title: 'Meter readings', body: 'electricity usage in December' })],
  folders: [],
  goals: [r('g1', { title: 'Save money' })],
  milestones: [r('m1', { title: 'Cut electricity use', goalId: 'g1' })],
  notifications: [],
}

describe('searchAll', () => {
  it('needs two characters and matches every word', () => {
    expect(searchAll(data, 'e')).toEqual([])
    expect(searchAll(data, 'electricity bill').map((x) => x.id)).toEqual(['t1'])
  })
  it('ranks title matches above body matches, then newer first', () => {
    const ids = searchAll(data, 'electricity').map((x) => x.id)
    expect(ids.slice(0, 2).sort()).toEqual(['m1', 't1']) // title matches first
    expect(ids.slice(2)).toEqual(['t2', 'n1']) // body matches, most recently updated first
  })
  it('labels where a result lives', () => {
    expect(searchAll(data, 'find the')[0]).toMatchObject({ kind: 'subtask', detail: 'in Pay electricity bill', page: 'tasks' })
    expect(searchAll(data, 'cut')[0]).toMatchObject({ kind: 'milestone', detail: 'in Save money', page: 'goals' })
  })
  it('includes private notes only when they are supplied', () => {
    expect(searchAll(data, 'secret').length).toBe(0)
    expect(searchAll({ ...data, privateNotes: [{ id: 'p1', title: 'Secret plan', body: '' }] }, 'secret')[0]).toMatchObject({
      kind: 'private',
      page: 'notes',
    })
  })
})

describe('parseQuickAdd', () => {
  it('recognises task and note prefixes', () => {
    expect(parseQuickAdd('task: call the bank')).toEqual({ kind: 'task', title: 'call the bank' })
    expect(parseQuickAdd('+ buy milk')).toEqual({ kind: 'task', title: 'buy milk' })
    expect(parseQuickAdd('Note:ideas')).toEqual({ kind: 'note', title: 'ideas' })
  })
  it('ignores ordinary searches', () => {
    expect(parseQuickAdd('task manager')).toBeNull()
    expect(parseQuickAdd('task:')).toBeNull()
  })
})
