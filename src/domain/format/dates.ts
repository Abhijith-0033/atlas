export type DateStyle = 'system' | 'iso' | 'dmy' | 'mdy'
export type TimeStyle = 'system' | '12h' | '24h'

const parts = (key: string) => ({ y: key.slice(0, 4), m: key.slice(5, 7), d: key.slice(8, 10) })
const utcDate = (key: string) => new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10))))

/** A calendar day ('YYYY-MM-DD') in the user's chosen style. Invalid input is returned unchanged. */
export function formatDateKey(key: string, style: DateStyle, locale: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return key
  const { y, m, d } = parts(key)
  if (style === 'iso') return key
  if (style === 'dmy') return `${d}/${m}/${y}`
  if (style === 'mdy') return `${m}/${d}/${y}`
  return utcDate(key).toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
}

/** A clock time ('HH:MM') as 12-hour, 24-hour, or the locale's own habit. */
export function formatTime(hm: string, style: TimeStyle, locale: string): string {
  if (!/^\d{2}:\d{2}$/.test(hm)) return hm
  if (style === '24h') return hm
  const d = new Date(Date.UTC(1970, 0, 1, Number(hm.slice(0, 2)), Number(hm.slice(3, 5))))
  return d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC', ...(style === '12h' ? { hour12: true } : {}) })
}

/** "2026-12-09 14:30" (as stored on focus sessions) in the chosen styles. */
export function formatDateTime(value: string, date: DateStyle, time: TimeStyle, locale: string): string {
  const [d, t] = value.split(' ')
  return [d ? formatDateKey(d, date, locale) : '', t ? formatTime(t, time, locale) : ''].filter(Boolean).join(' ')
}
