import { describe, expect, it } from 'vitest'
import { focusStats } from './stats'

const at = (day: number, h: number) => new Date(2026, 11, day, h).getTime()

describe('focusStats', () => {
  it('totals focus minutes per local day and ignores breaks', () => {
    const s = focusStats(
      [
        { kind: 'focus', startedAt: at(9, 9), actualSec: 1500 },
        { kind: 'focus', startedAt: at(9, 11), actualSec: 900 },
        { kind: 'focus', startedAt: at(8, 10), actualSec: 1500 },
        { kind: 'shortBreak', startedAt: at(9, 10), actualSec: 300 },
        { kind: 'focus', startedAt: 'bad', actualSec: 100 },
      ],
      '2026-12-09',
      3,
    )
    expect(s.todayMin).toBe(40)
    expect(s.todaySessions).toBe(2)
    expect(s.series.map((p) => p.value)).toEqual([0, 25, 40])
  })
})
