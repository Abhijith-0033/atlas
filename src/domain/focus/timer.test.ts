import { describe, expect, it } from 'vitest'
import { IDLE, elapsedMs, formatClock, isFinished, nextBreak, pause, remainingSec, resume, start } from './timer'

describe('focus timer', () => {
  it('counts down from timestamps', () => {
    const s = start('focus', 1500, 1_000_000)
    expect(remainingSec(s, 1_000_000)).toBe(1500)
    expect(remainingSec(s, 1_000_000 + 60_000)).toBe(1440)
    expect(isFinished(s, 1_000_000 + 1_499_000)).toBe(false)
    expect(isFinished(s, 1_000_000 + 1_500_000)).toBe(true)
  })
  it('does not count paused time', () => {
    let s = start('focus', 600, 0)
    s = pause(s, 120_000)
    expect(elapsedMs(s, 999_000)).toBe(120_000) // paused: frozen however long it sits
    s = resume(s, 500_000)
    expect(elapsedMs(s, 560_000)).toBe(180_000)
    expect(remainingSec(s, 560_000)).toBe(420)
  })
  it('finishes correctly after the app was closed for a long time', () => {
    const s = start('focus', 1500, 0)
    expect(isFinished(s, 10 * 3_600_000)).toBe(true)
    expect(remainingSec(s, 10 * 3_600_000)).toBe(0)
  })
  it('ignores invalid transitions and a clock set backwards', () => {
    expect(pause(IDLE, 5)).toBe(IDLE)
    expect(resume(start('focus', 60, 0), 5).phase).toBe('running')
    expect(elapsedMs(start('focus', 60, 1000), 500)).toBe(0)
    expect(isFinished(IDLE, 1e12)).toBe(false)
  })
  it('chooses long breaks every fourth session', () => {
    expect([1, 2, 3, 4, 5, 8].map((n) => nextBreak(n, 4))).toEqual([
      'shortBreak',
      'shortBreak',
      'shortBreak',
      'longBreak',
      'shortBreak',
      'longBreak',
    ])
    expect(nextBreak(0, 4)).toBe('shortBreak')
  })
  it('formats the clock', () => {
    expect([formatClock(1500), formatClock(61), formatClock(5)]).toEqual(['25:00', '1:01', '0:05'])
  })
})
