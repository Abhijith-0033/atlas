# 0005: Notification centre and client-side scheduler

Status: accepted (server push follows in a later phase)

- Notifications are an engine entity (`notifications`), so they persist, sync, and delete to Trash like everything else. System-generated: create and edit are hidden (`ops`).
- Reminders come from a pure function (`dueReminders`) with deterministic keys (`kind:recordId:date`) so a reminder is never created twice, even across devices once synced. Deleted notifications still count as existing for that day.
- Quiet hours suppress creation; reminders still due afterwards are created when the window ends.
- Device notifications use the service worker `showNotification`. They work while the app is open or recently active. True background delivery needs Web Push with VAPID and a server scheduler (next notification phase); it is never assumed.
- Mark read/unread is a `toggleField` (no dialog). Clear all is one bulk confirmation. Single deletes confirm.
- Settings are stored locally in Dexie (`settings` table) for now; syncing them is part of the settings phase.
