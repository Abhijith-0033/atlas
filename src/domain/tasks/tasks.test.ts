import { describe, expect, it } from 'vitest'
import { habitEntity, taskEntity } from '../entities'
import { nextDue } from './recurrence'
import { inView } from './views'

describe('nextDue', () => {
  it('handles daily and weekly intervals', () => {
    expect(nextDue({ repeat: 'daily', every: 3 }, '2026-12-30')).toBe('2027-01-02')
    expect(nextDue({ repeat: 'weekly' }, '2026-12-09')).toBe('2026-12-16')
  })
  it('keeps the month-end anchor', () => {
    expect(nextDue({ repeat: 'monthly' }, '2027-01-31')).toBe('2027-02-28')
    expect(nextDue({ repeat: 'monthly' }, '2027-02-28', 31)).toBe('2027-03-31')
  })
  it('handles leap days yearly', () => {
    expect(nextDue({ repeat: 'yearly' }, '2028-02-29')).toBe('2029-02-28')
    expect(nextDue({ repeat: 'yearly' }, '2029-02-28', 29)).toBe('2030-02-28')
  })
  it('stops at the end date and for non-repeating tasks', () => {
    expect(nextDue({ repeat: 'daily', until: '2026-12-10' }, '2026-12-10')).toBeNull()
    expect(nextDue({ repeat: 'none' }, '2026-12-10')).toBeNull()
  })
})

describe('inView', () => {
  const today = '2026-12-09'
  it('classifies tasks', () => {
    expect(inView('overdue', { status: 'not_started', dueDate: '2026-12-08' }, today)).toBe(true)
    expect(inView('today', { status: 'in_progress', dueDate: today }, today)).toBe(true)
    expect(inView('open', { status: 'completed' }, today)).toBe(false)
    expect(inView('overdue', { status: 'not_started', dueDate: '' }, today)).toBe(false)
    expect(inView('completed', { status: 'completed' }, today)).toBe(true)
  })
})

describe('conditional entity fields', () => {
  it('hides repeatEvery and repeatUntil when task does not repeat and clears them in derive', () => {
    const repeatEvery = taskEntity.fields.find((f) => f.name === 'repeatEvery')!
    const repeatUntil = taskEntity.fields.find((f) => f.name === 'repeatUntil')!
    expect(repeatEvery.showWhen?.({ repeat: 'none' })).toBe(false)
    expect(repeatUntil.showWhen?.({ repeat: 'none' })).toBe(false)
    expect(repeatEvery.showWhen?.({ repeat: 'weekly' })).toBe(true)
    expect(repeatUntil.showWhen?.({ repeat: 'weekly' })).toBe(true)

    const parsed = taskEntity.schema.safeParse({
      title: 'Test',
      priority: 'normal',
      status: 'not_started',
      repeat: 'none',
      repeatEvery: undefined,
      repeatUntil: undefined,
    })
    expect(parsed.success).toBe(true)
    expect(taskEntity.derive?.({ repeat: 'none', status: 'not_started' }, undefined, 1000)).toMatchObject({
      repeatEvery: undefined,
      repeatUntil: undefined,
      repeatAnchor: undefined,
    })
  })

  it('hides target and unit when habit is yes_no and accepts undefined target', () => {
    const target = habitEntity.fields.find((f) => f.name === 'target')!
    const unit = habitEntity.fields.find((f) => f.name === 'unit')!
    expect(target.showWhen?.({ kind: 'yes_no' })).toBe(false)
    expect(unit.showWhen?.({ kind: 'yes_no' })).toBe(false)
    expect(target.showWhen?.({ kind: 'numeric' })).toBe(true)
    expect(unit.showWhen?.({ kind: 'numeric' })).toBe(true)

    const parsed = habitEntity.schema.safeParse({
      name: 'Stretch',
      kind: 'yes_no',
      target: undefined,
      unit: undefined,
    })
    expect(parsed.success).toBe(true)
    expect(habitEntity.derive?.({ kind: 'yes_no' }, undefined, 1000)).toEqual({ target: undefined, unit: undefined })
  })
})
