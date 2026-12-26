# 0003: Check-ins skip the confirmation dialog and offer Undo

Status: accepted
Rule: every edit and delete confirms through ConfirmDialog (AGENTS.md rule 3).
Exception: habit check-ins are a daily, high-frequency action. They set `confirm: { edit: false, delete: false }` in their entity config and show an Undo toast instead. The exception is declared in config so it is visible in review; no other entity uses it. Editing or deleting the habit itself still confirms.
