/** Date keys are local-calendar 'YYYY-MM-DD' strings; arithmetic runs in UTC so DST never shifts a day. */
const pad = (n: number) => String(n).padStart(2, '0')
export const toDateKey = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const utc = (k: string) => {
  const [y, m, d] = k.split('-').map(Number)
  return Date.UTC(y!, m! - 1, d!)
}
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 86_400_000)
export const addDays = (k: string, n: number) => new Date(utc(k) + n * 86_400_000).toISOString().slice(0, 10)
export const timeKey = (d: Date = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
export const weekdayOf = (k: string) => new Date(utc(k)).getUTCDay() // 0 = Sunday
export const monthStart = (year: number, month: number) => `${year}-${pad(month + 1)}-01` // month is 0-11
export const formatDay = (
  k: string,
  opts: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' },
  locale?: string,
) => new Date(utc(k)).toLocaleDateString(locale, { ...opts, timeZone: 'UTC' })
