# 0019: Focus mode

Status: accepted

- The timer is a pure state machine over timestamps (`domain/focus/timer.ts`): it stays correct through tab throttling, phone sleep and app restarts, and a timer that ended while the app was closed finishes on the next open. Its state is saved per device and is not synced. Durations, the long-break interval and break reminders come from settings.
- Completed sessions, and sessions ended early after at least one minute, are saved as `focusSessions` records through the entity engine, so they sync, appear in a history list with the same delete and Trash behavior as everything else, and feed the daily chart. Breaks are not logged. Accidental starts under a minute leave no record.
- The end-of-session reminder is an in-app notification (deduplicated by session start) and, if device notifications are on, a local browser notification. It only fires while Atlas is open or recently active; there is no server push for timers, so a session that ends while the app is closed is reported when it is next opened.
- A wake lock keeps the screen on while a session runs (where supported). Distraction-free view is a full-screen clock; Escape exits it.
- Not included: per-task time totals on the task itself, ambient sounds, and automatic start of the next session.
