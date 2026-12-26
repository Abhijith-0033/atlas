/** Local calendar day and clock time in an IANA time zone (the user's, not the server's). Shared with the server scheduler. */
export function localDateTime(now: Date, tz: string): { today: string; nowHM: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const g = (t: string) => parts.find((p) => p.type === t)!.value
  return { today: `${g('year')}-${g('month')}-${g('day')}`, nowHM: `${g('hour')}:${g('minute')}` }
}
