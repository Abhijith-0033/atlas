import { describe, expect, it } from 'vitest'
import { formatParsedSummary, parseSmartTask } from './smartAdd'

describe('parseSmartTask', () => {
  const today = '2026-12-20' // Sunday

  it('parses tomorrow and 12-hour time', () => {
    const p = parseSmartTask('call bank tomorrow 5pm', today)
    expect(p).toEqual({ title: 'call bank', dueDate: '2026-12-21', dueTime: '17:00' })
    expect(formatParsedSummary(p)).toBe('Due 2026-12-21 · at 17:00')
  })

  it('parses repeat monthly', () => {
    const p = parseSmartTask('pay rent every month', today)
    expect(p).toEqual({ title: 'pay rent', repeat: 'monthly' })
  })

  it('parses weekday, 24h time, and urgent priority', () => {
    const p = parseSmartTask('urgent dentist friday 14:30', today)
    expect(p).toEqual({ title: 'dentist', dueDate: '2026-12-25', dueTime: '14:30', priority: 'urgent' })
  })

  it('parses relative days and interval repeats', () => {
    expect(parseSmartTask('water plants in 3 days', today)).toEqual({ title: 'water plants', dueDate: '2026-12-23' })
    expect(parseSmartTask('backup every 2 weeks', today)).toEqual({ title: 'backup', repeat: 'weekly', repeatEvery: 2 })
  })
})
