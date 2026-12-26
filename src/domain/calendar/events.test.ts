import { describe, expect, it } from 'vitest'
import type { Entity } from '@/core/db'
import { eventsForDay, marksFor, overdueItems } from './events'

const b = { version: 1, updatedAt: 0, deletedAt: null }
const e = (id: string, o: Record<string, unknown>): Entity => ({ ...b, createdAt: 0, id, ...o })
const all = { tasks: true, goals: true, habits: true, reminders: true }
const none = { tasks: false, goals: false, habits: false, reminders: false }
const today = '2026-12-09'
const d = {
  tasks: [
    e('t1', { title: 'Pay rent', status: 'not_started', dueDate: '2026-12-08' }),
    e('t2', { title: 'Call', status: 'completed', dueDate: today }),
  ],
  notes: [],
  habits: [e('h1', { name: 'Read', kind: 'yes_no' }), e('h2', { name: 'Water', kind: 'numeric', target: 3, unit: 'L' })],
  checkins: [e('c1', { habitId: 'h1', date: '2026-12-08', value: 1 }), e('c2', { habitId: 'h2', date: today, value: 1 })],
  notifications: [e('n1', { title: 'Due today: Call', createdAt: new Date(2026, 11, 9, 10).getTime() })],
  goals: [
    e('g1', { title: 'Save money', status: 'active', targetDate: '2026-12-20' }),
    e('g2', { title: 'Old goal', status: 'active', targetDate: '2026-12-01' }),
  ],
  milestones: [
    e('m1', { goalId: 'g1', title: 'Open savings account', done: false, dueDate: '2026-12-12' }),
    e('m2', { goalId: 'g1', title: 'Pick a bank', done: true, dueDate: '2026-12-08' }),
  ],
}

describe('eventsForDay', () => {
  it('marks overdue tasks and completed tasks', () => {
    expect(eventsForDay(d, '2026-12-08', today, all).find((x) => x.kind === 'task')?.status).toBe('overdue')
    expect(eventsForDay(d, today, today, all).find((x) => x.kind === 'task')?.status).toBe('done')
  })
  it('reports habits as done, missed or open, never in the future', () => {
    const yesterday = eventsForDay(d, '2026-12-08', today, all).filter((x) => x.kind === 'habit')
    expect(yesterday.map((x) => [x.title, x.status])).toEqual([
      ['Read', 'done'],
      ['Water', 'missed'],
    ])
    const now = eventsForDay(d, today, today, all).filter((x) => x.kind === 'habit')
    expect(now.map((x) => [x.title, x.status, x.detail])).toEqual([
      ['Read', 'open', 'Not yet today'],
      ['Water', 'open', '1 / 3 L'],
    ])
    expect(eventsForDay(d, '2026-12-10', today, all).filter((x) => x.kind === 'habit')).toEqual([])
  })
  it('shows goal target dates and milestone dates', () => {
    expect(eventsForDay(d, '2026-12-20', today, all).map((x) => [x.kind, x.title, x.status])).toEqual([['goal', 'Save money', 'open']])
    expect(eventsForDay(d, '2026-12-12', today, all)[0]).toMatchObject({ title: 'Open savings account', detail: 'Milestone of Save money' })
    expect(eventsForDay(d, '2026-12-08', today, all).find((x) => x.title === 'Pick a bank')?.status).toBe('done')
    expect(eventsForDay(d, '2026-12-01', today, all)[0]).toMatchObject({ title: 'Old goal', status: 'overdue' })
  })
  it('lists reminders sent that day and honours layer toggles', () => {
    expect(eventsForDay(d, today, today, all).some((x) => x.kind === 'reminder')).toBe(true)
    expect(eventsForDay(d, today, today, none)).toEqual([])
  })
  it('uses distinct markers per kind', () => {
    expect(marksFor(eventsForDay(d, '2026-12-08', today, all))).toEqual(['task', 'goal', 'habit', 'missed'])
  })
})

describe('overdueItems', () => {
  it('lists open work whose date has passed, oldest first', () => {
    expect(overdueItems(d, today, all).map((x) => x.title)).toEqual(['Old goal', 'Pay rent'])
  })
  it('respects layers', () => {
    expect(overdueItems(d, today, { ...none, goals: true }).map((x) => x.title)).toEqual(['Old goal'])
  })
})
