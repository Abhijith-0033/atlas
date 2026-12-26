import { describe, expect, it } from 'vitest'
import { monthGrid, weekOf } from './grid'

describe('monthGrid', () => {
  it('starts on the configured weekday and spans six weeks', () => {
    const mon = monthGrid(2026, 11, 1) // December 2026 begins on a Tuesday
    expect(mon).toHaveLength(6)
    expect(mon.every((w) => w.length === 7)).toBe(true)
    expect(mon[0]![0]!.date).toBe('2026-11-30')
    expect(monthGrid(2026, 11, 0)[0]![0]!.date).toBe('2026-11-29')
  })
  it('flags days outside the month', () => {
    const g = monthGrid(2026, 11, 1).flat()
    expect(g.filter((c) => c.inMonth)).toHaveLength(31)
    expect(g.find((c) => c.date === '2026-12-01')?.inMonth).toBe(true)
    expect(g.find((c) => c.date === '2026-11-30')?.inMonth).toBe(false)
  })
})

describe('weekOf', () => {
  it('returns the week containing a date for either week start', () => {
    expect(weekOf('2026-12-09', 1)[0]).toBe('2026-12-07')
    expect(weekOf('2026-12-09', 1)[6]).toBe('2026-12-13')
    expect(weekOf('2026-12-09', 0)[0]).toBe('2026-12-06')
    expect(weekOf('2026-12-06', 1)[0]).toBe('2026-11-30') // a Sunday belongs to the week that began the Monday before
  })
})
