import { describe, expect, it } from 'vitest'
import { formatDuration, secondsByTask } from './timeSpent'

describe('timeSpent', () => {
  it('sums only focus sessions per task', () => {
    const map = secondsByTask([
      { kind: 'focus', taskId: 't1', actualSec: 1500 },
      { kind: 'shortBreak', taskId: 't1', actualSec: 300 },
      { kind: 'focus', taskId: 't1', actualSec: 900 },
      { kind: 'focus', taskId: 't2', actualSec: 3000 },
    ])
    expect(map.get('t1')).toBe(2400)
    expect(map.get('t2')).toBe(3000)
    expect(formatDuration(2400)).toBe('40m')
    expect(formatDuration(5400)).toBe('1h 30m')
    expect(formatDuration(3600)).toBe('1h')
    expect(formatDuration(0)).toBe('')
  })
})
