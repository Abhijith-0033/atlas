/** Single source of truth for tunable behaviour. User overrides and server limits layer on top in later phases. */
export const APP_DEFAULTS = {
  habits: { graceDays: 0, windowDays: 30, stripDays: 28 },
  dashboard: { rangeDays: 14, rangeOptions: [7, 14, 30], upcomingDays: 7, streakInsightMin: 3 },
  calendar: { weekStart: 1 as 0 | 1, maxDots: 4, agendaDays: 14 },
  notes: {
    maxAttachmentBytes: 10 * 1024 * 1024,
    allowedTypes: [
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
      'audio/webm',
      'audio/ogg',
      'audio/mp4',
      'audio/mpeg',
      'audio/wav',
      'video/mp4',
      'video/webm',
      'video/quicktime',
      'application/pdf',
      'text/plain',
    ] as readonly string[],
  },
  vault: { pbkdf2Iterations: 600_000, minPasswordLength: 12, autoLockMinutes: 5, maxFailedAttempts: 5, lockoutSeconds: 30 },
  focus: { focusMin: 25, shortBreakMin: 5, longBreakMin: 15, longEvery: 4 },
  limits: { maxAttachmentMb: 25, maxAutoLockMinutes: 120 }, // administrator limits: users can tune below these, never above
  toast: { durationMs: 6000 },
} as const
