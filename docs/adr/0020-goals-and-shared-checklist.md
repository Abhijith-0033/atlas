# 0020: Goals, milestones and one shared checklist

Status: accepted

- A goal has a target date, a status (active, achieved, paused), milestones, and links to existing tasks and habits. Progress is finished items over all items, where items are the goal's milestones plus its linked tasks (cancelled tasks and links to deleted tasks are left out). It is shown with its counts and has no percentage until there is at least one item. Habits are shown as consistency (percentage of the window and current streak, using your streak settings) and are never blended into the progress number.
- Completion history: milestones record `completedAt` and goals record `achievedAt` through the entity `derive` hook (kept across edits, cleared on reopen). Marking achieved and ticking milestones are quick toggles; editing or deleting a goal or milestone confirms. Deleting a goal removes its milestones with it, and Restore brings them back.
- `ChildChecklist` replaces the old subtask list: one component now serves subtasks and milestones (add, tick, rename, delete, progress, optional date). The form gained a `multirelation` field type for linking several records.
- Sync no longer lists tables by hand: it transacts over all local tables and takes the entity type from the domain, so a new entity cannot be left out by mistake (the server constraint in the migration is still required).
- Not included: goal templates, sub-goals, recurring milestones, and showing goal target dates on the calendar.
