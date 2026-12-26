/** Single source for page shortcuts ("g" then a letter). The handlers and the help screen both read this. */
export const PAGE_LETTERS: Record<string, string> = {
  dashboard: 'h',
  today: 'o',
  tasks: 't',
  notes: 'n',
  journal: 'j',
  habits: 'b',
  goals: 'g',
  focus: 'f',
  calendar: 'c',
  notifications: 'a',
  settings: 's',
  reports: 'r',
}
export const LETTER_TARGETS: Record<string, string> = Object.fromEntries(
  Object.entries(PAGE_LETTERS).map(([page, letter]) => [letter, page]),
)

export const GENERAL_SHORTCUTS = [
  { keys: 'Ctrl or ⌘ + K', label: 'Open the command palette' },
  { keys: '/', label: 'Search' },
  { keys: '?', label: 'Show this list' },
  { keys: 'Esc', label: 'Close a dialog or the palette' },
  { keys: '↑ ↓ Enter', label: 'Move through and run palette results' },
]
