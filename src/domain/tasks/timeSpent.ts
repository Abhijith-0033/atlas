/** Pure helpers for computing focus minutes logged per task and for the current day. */

export function secondsByTask(sessions: readonly Record<string, unknown>[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const s of sessions) {
    if (s.kind !== 'focus' || typeof s.taskId !== 'string' || !s.taskId) continue
    const sec = Math.max(0, Number(s.actualSec ?? 0))
    if (sec > 0) map.set(s.taskId, (map.get(s.taskId) ?? 0) + sec)
  }
  return map
}

export function formatDuration(totalSeconds: number): string {
  const min = Math.round(totalSeconds / 60)
  if (min <= 0) return ''
  if (min < 60) return `${min}m`
  const h = Math.floor(min / 60)
  const rem = min % 60
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`
}
