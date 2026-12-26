# 0018: Unified calendar and task completion trends

Status: accepted

- One calendar page shows task due dates, habit progress (done, missed, or open today) and the reminders that were sent, each as a toggleable layer with a distinct marker shape (filled dot, ring, red ring, square) so color is never the only cue. `domain/calendar/events.ts` builds each day from real records; there are no generated events. The earlier tasks-only calendar was removed; Tasks keeps List and Board.
- `MonthCalendar` is a shared pattern (grid, month navigation, week start from settings). Month grid logic moved to the domain layer.
- Navigation follows the brief: on phones Home, Tasks, Notes and Habits are in the bottom bar and Calendar, Alerts, Settings and Sign out are under More; desktop shows everything. More carries the badge for unread alerts and sync review.
- Tasks now record `completedAt`. The entity `derive` hook receives the previous record and the time, so the stamp is set when a task becomes completed, kept across later edits, cleared on reopen, and also applies to quick checkbox and board changes. The dashboard chart and the weekly insight count only tasks with a recorded time; tasks completed earlier have none and are not estimated.
- Not included: recurring-task future occurrences are not projected onto the calendar (the next occurrence appears once the current one is completed), habits assume a daily schedule, and there is no day, week or agenda view yet.
