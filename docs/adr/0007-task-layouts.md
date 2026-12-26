# 0007: Board and calendar are layouts of the same page, not separate modules

Status: accepted
`EntityPage` accepts `renderBody`, so the Board and Calendar reuse its search, view tabs, trash, form, edit and delete confirmations. Cards and cells only render; every change still goes through the entity engine.
Board moves use a "Move to" select (works with touch and keyboard, no drag library). Moving a card to Completed runs the same path as the checkbox, so repeating tasks still create their next occurrence.
The calendar shows tasks by due date. Habit check-ins and reminders join it in the unified-calendar step. Week start comes from `APP_DEFAULTS.calendar` until the settings phase exposes it.
