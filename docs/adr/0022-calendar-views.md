# 0022: Calendar views and goal dates

Status: accepted

- Goal target dates and milestone due dates are a fourth layer (diamond marker) on the same calendar, with done, open and overdue states from real records. Paused goals still appear on their date.
- Four views read the same pure `eventsForDay`: Month (grid plus day detail), Week (seven day columns that stack on phones; tap a day heading to open that day), Day, and Agenda (the next 14 days with events, with an Overdue section above it so late tasks, goals and milestones never drop out of view). The shared `DayEvents` list renders all of them. The opening view is a setting.
- Not included: dragging items to change dates, creating items by clicking a day, time-of-day scheduling (items have dates, not times), and projecting future occurrences of repeating tasks.
