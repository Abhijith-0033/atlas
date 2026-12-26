# 0010: Web Push with a server scheduler

Status: accepted

- Browser: `src/sw.ts` (injectManifest) shows pushes and deep-links on click (`/#tasks`, `/#habits`). Subscriptions are per device in `push_subscriptions`; the user can list and remove devices. Sign-out unsubscribes and deletes this device's row.
- Server: Supabase Cron calls the `send-reminders` Edge Function every minute, authenticated by a shared secret header. It imports the app's own `dueReminders`, `notificationSettingsSchema` and `localDateTime`, so server and app can never disagree about what is due. Those files are kept free of app-only imports (relative `.ts` paths) for that reason. Each user's settings and IANA time zone sync to `notification_prefs` whenever settings change.
- Reliability: a `(user, key)` primary key in `push_deliveries` claims each reminder before sending, so overlapping runs cannot double-send. Transient failures retry up to 3 times; 404/410 mark the subscription expired. The notification `tag` equals the in-app reminder key, so a device shows each reminder once even if both the app and the server fire it.
- Limits: delivery depends on the browser and OS and is never promised. iPhone needs iOS 16.4+ and a Home Screen install. The scheduler reads up to 1,000 rows per query and scans every user each minute, which is fine for early use and should move to a due-time index before scale. VAPID keys and the cron secret live only in Supabase secrets.
