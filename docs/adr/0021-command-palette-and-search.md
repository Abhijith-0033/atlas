# 0021: Command palette, global search and shortcuts

Status: accepted

- One palette (Ctrl/Cmd+K, or `/`) searches tasks, subtasks, habits, notes, folders, goals, milestones and alert history, runs navigation and actions (theme, lock private notes, sign out), and creates items by typing `task: ...`, `+ ...` or `note: ...`. A created item shows an Undo toast. The UI is the generic `CommandPalette` pattern (combobox and listbox semantics, arrow keys, Enter, Esc); the ranking and quick-add parsing are pure and tested in `domain/search`.
- Search is local over the records already on the device, with no server index. Every word must match; title matches rank above body matches, then newest first. A minimum of two characters is required.
- Private notes are searched only while the vault is unlocked: the palette decrypts them in memory when it opens and drops them when it closes or the vault locks. Nothing about them is stored or logged, and a search that opened a private note is not added to recent searches. Recent searches (last five) are device-local and can be cleared.
- Shortcuts come from one list (`app/shortcuts.ts`) that drives both the handlers and the help screen: `g` then a letter changes page, `?` lists them. Plain keys never fire while typing or while a dialog is open; Ctrl/Cmd+K always works. On phones, Search is in the More menu.
- Not included: fuzzy matching or typo tolerance, searching inside attachments, search filters (by type or date), and customizable shortcuts.
