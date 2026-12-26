# 0004: Quick toggles, cascades and recurrence-on-completion

Status: accepted

- `quickSet` may change only an entity's declared `toggleField` (task status, subtask done). It skips the dialog and must be paired with an Undo toast. Editing any other field still confirms.
- `discardCreated` soft-deletes a record the same action just created, solely to power Undo (the next occurrence of a recurring task).
- Child entities (`children` in config) are deleted, restored and purged with their parent in one transaction. Only children deleted together with the parent are restored with it.
- Recurrence creates the next task when the current one is completed (due-date based, calendar days, month-end anchored). Skip, pause, "this and following" and weekday sets are not built yet.
