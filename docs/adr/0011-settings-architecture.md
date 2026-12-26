# 0011: Settings architecture

Status: accepted

- One validated document per user (`core/settings/schema.ts`), versioned, with a migration hook. Each section validates on its own, so one corrupt value falls back alone. All defaults and administrator ceilings (`APP_DEFAULTS.limits`) come from config; a user can tune below a ceiling, never above. Server-enforced limits (storage quotas, rate limits) stay server-side and are never read from this document.
- Stored locally in Dexie, synced to `user_settings` (RLS, owner only) by whole-document last-write-wins. Reasonable for small, rarely edited data; revisit if two devices edit often.
- The settings screen renders from `settingsUi.ts`: adding a preference means one schema line and one list entry.
- Preference changes apply immediately without a confirmation dialog because they are reversible, low risk and not user records. "Reset all settings", sign-out of other devices and sign-out everywhere always confirm.
- Reminder settings still live in their own document (also mirrored to `notification_prefs` for the scheduler). Folding them into this document is planned.
- Not built: workspace-level settings, feature-flag UI, per-item notification overrides, language and date-format preferences (needs the i18n pass), account deletion (needs a server function), per-session listing (not exposed by the auth client).
