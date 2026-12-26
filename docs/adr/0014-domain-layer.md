# 0014: A pure domain layer and a query layer

Status: accepted
Business rules (streaks, recurrence, task views, reminders, analytics, folders, attachment rules), entity definitions and settings schemas moved to `src/domain/`. They have no React or storage code, so they are unit tested directly and the server scheduler imports the same reminder files. `core/queries.ts` (`useRecords`, `useRecordSets`, `readRecords`, `getRecord`) replaces direct database reads in screens; attachments and notification settings moved into `core`. `SettingsPage` receives the notification settings as a child composed in `app/`, so features no longer import each other. This removed all 28 baseline violations.
