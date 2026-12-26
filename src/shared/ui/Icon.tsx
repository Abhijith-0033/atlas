import type { ReactNode } from 'react'

export type IconName =
  | 'home'
  | 'tasks'
  | 'notes'
  | 'habits'
  | 'reports'
  | 'goals'
  | 'focus'
  | 'calendar'
  | 'notifications'
  | 'settings'
  | 'search'
  | 'menu'
  | 'plus'
  | 'back'
  | 'clock'
  | 'repeat'
  | 'checkDoc'
  | 'cancelDoc'
  | 'chevronRight'
  | 'chevronDown'
  | 'check'
  | 'download'
  | 'logout'
  | 'more'
  | 'user'
  | 'send'
  | 'spark'
  | 'book'
  | 'trash'
  | 'list'
  | 'kanban'
  | 'users'
  | 'bold'
  | 'italic'
  | 'h2'
  | 'h3'
  | 'bulletList'
  | 'orderedList'
  | 'checklist'
  | 'link'
  | 'undo'
  | 'redo'
  | 'pin'
  | 'star'
  | 'archive'
  | 'edit'
  | 'paperclip'
  | 'camera'
  | 'mic'
  | 'brush'
  | 'x'
  | 'sun'
  | 'moon'

const PATHS: Record<IconName, ReactNode> = {
  home: (
    <>
      <path d="M3.5 10.5 12 3.5l8.5 7" />
      <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
    </>
  ),
  tasks: (
    <>
      <rect x="3.5" y="4.5" width="4" height="4" rx="1" />
      <rect x="3.5" y="10.5" width="4" height="4" rx="1" />
      <rect x="3.5" y="16.5" width="4" height="4" rx="1" />
      <path d="M10.5 6.5h10M10.5 12.5h10M10.5 18.5h10" />
    </>
  ),
  notes: (
    <>
      <path d="M6.5 3.5h8l4 4v12a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5.5 19.5V5A1.5 1.5 0 0 1 7 3.5Z" />
      <path d="M14 3.5V8h4.5M9 12.5h6M9 16h4.5" />
    </>
  ),
  habits: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.5 12.2 2.4 2.4 4.8-5" />
    </>
  ),
  reports: (
    <>
      <path d="M4.5 19.5h15" />
      <rect x="6" y="11.5" width="3" height="8" rx="1" />
      <rect x="10.5" y="6.5" width="3" height="13" rx="1" />
      <rect x="15" y="14" width="3" height="5.5" rx="1" />
    </>
  ),
  goals: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  focus: (
    <>
      <circle cx="12" cy="13" r="7.5" />
      <path d="M12 9v4l2.5 2M9.5 3.5h5M12 3.5v2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" />
    </>
  ),
  notifications: (
    <>
      <path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14l1.5-2Z" />
      <path d="M10 19.5a2 2 0 0 0 4 0" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </>
  ),
  menu: <path d="M4.5 7.5h15M4.5 12h15M4.5 16.5h10" />,
  plus: <path d="M12 5v14M5 12h14" />,
  back: <path d="M15 5.5 8.5 12 15 18.5" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  repeat: (
    <>
      <path d="M17 4.5 20 7.5l-3 3" />
      <path d="M4 11.5V10a2.5 2.5 0 0 1 2.5-2.5H20" />
      <path d="m7 19.5-3-3 3-3" />
      <path d="M20 12.5V14a2.5 2.5 0 0 1-2.5 2.5H4" />
    </>
  ),
  checkDoc: (
    <>
      <path d="M7 3.5h7.5L18.5 7.5v12a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 7 3.5Z" />
      <path d="m9 13 2 2 4-4.2" />
    </>
  ),
  cancelDoc: (
    <>
      <path d="M7 3.5h7.5L18.5 7.5v12a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 7 3.5Z" />
      <path d="m9.5 11.5 5 5M14.5 11.5l-5 5" />
    </>
  ),
  chevronRight: <path d="m9.5 6 6 6-6 6" />,
  chevronDown: <path d="m6 9.5 6 6 6-6" />,
  check: <path d="m5 12.5 4.5 4.5 9.5-10" />,
  download: (
    <>
      <path d="M12 4.5v10.5M8 11.5l4 4 4-4" />
      <path d="M5 19h14" />
    </>
  ),
  logout: (
    <>
      <path d="M10 4.5H6a1.5 1.5 0 0 0-1.5 1.5v12A1.5 1.5 0 0 0 6 19.5h4" />
      <path d="m14.5 16 4-4-4-4M18.5 12H9.5" />
    </>
  ),
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 19.5a7 7 0 0 1 14 0" />
    </>
  ),
  send: <path d="M20.5 4.5 3.5 11.5l6.8 2.2 2.2 6.8 8-16Z" />,
  spark: <path d="M12 3.5 14.3 9.7 20.5 12l-6.2 2.3L12 20.5l-2.3-6.2L3.5 12l6.2-2.3L12 3.5Z" />,
  book: (
    <>
      <path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h11.5v16H7a2.5 2.5 0 0 0-2.5 2.5V5.5Z" />
      <path d="M7 19h11.5v2H7a2.5 2.5 0 0 1 0-5" />
      <path d="M9 8h6M9 12h4.5" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 7h15M9.5 7V4.5h5V7" />
      <path d="M6.5 7 7.5 19.5a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4L17.5 7" />
    </>
  ),
  list: (
    <>
      <path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11" />
      <circle cx="4.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="17.5" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  kanban: (
    <>
      <rect x="3.5" y="4.5" width="4.5" height="14" rx="1.2" />
      <rect x="9.75" y="4.5" width="4.5" height="9" rx="1.2" />
      <rect x="16" y="4.5" width="4.5" height="12" rx="1.2" />
    </>
  ),
  users: (
    <>
      <circle cx="9.5" cy="8.5" r="3" />
      <path d="M3.5 19a6 6 0 0 1 12 0" />
      <path d="M16 11a2.6 2.6 0 1 0 0-5.2" />
      <path d="M17.5 14.3a5 5 0 0 1 3 4.7" />
    </>
  ),
  bold: <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7V5Zm0 7h7a3.5 3.5 0 0 1 0 7H7v-7Z" />,
  italic: <path d="M14 5h4M6 19h4M15 5 9 19" />,
  h2: (
    <>
      <path d="M4 6v12M11 6v12M4 12h7" />
      <path d="M15 9.5a2.5 2.5 0 1 1 5 0c0 2.5-5 4-5 8.5h5" />
    </>
  ),
  h3: (
    <>
      <path d="M4 6v12M11 6v12M4 12h7" />
      <path d="M15 8h4.5l-2.5 4h.5a2.5 2.5 0 1 1-2 4" />
    </>
  ),
  bulletList: (
    <>
      <circle cx="5" cy="7" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="5" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="5" cy="17" r="1.2" fill="currentColor" stroke="none" />
      <path d="M9.5 7h10M9.5 12h10M9.5 17h10" />
    </>
  ),
  orderedList: (
    <>
      <path d="M4 7.5 5.5 6v4M4 14.5a1.5 1.5 0 0 1 3 0c0 1.3-3 2-3 3.5h3" />
      <path d="M10.5 7.5h9M10.5 12.5h9M10.5 17.5h9" />
    </>
  ),
  checklist: (
    <>
      <path d="m4.5 7.5 1.8 1.8 3.2-3.4M4.5 16l1.8 1.8 3.2-3.4" />
      <path d="M12.5 7.5h7M12.5 16h7" />
    </>
  ),
  link: (
    <>
      <path d="M10 13.5a4.5 4.5 0 0 0 6.4 0l2.4-2.4a4.5 4.5 0 0 0-6.4-6.4l-1.3 1.3" />
      <path d="M14 10.5a4.5 4.5 0 0 0-6.4 0L5.2 12.9a4.5 4.5 0 0 0 6.4 6.4l1.3-1.3" />
    </>
  ),
  undo: (
    <>
      <path d="M8 7H4v4" />
      <path d="M4 11a8 8 0 1 1 2.3 5.7" />
    </>
  ),
  redo: (
    <>
      <path d="M16 7h4v4" />
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
    </>
  ),
  pin: (
    <>
      <path d="M9 4.5h6l-1 5 3 3v1.5H7V12.5l3-3-1-5Z" />
      <path d="M12 14v5.5" />
    </>
  ),
  star: <path d="m12 3.8 2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.8l-5.1 2.7 1-5.7-4.1-4 5.7-.8L12 3.8Z" />,
  archive: (
    <>
      <rect x="3.5" y="4.5" width="17" height="4" rx="1" />
      <path d="M5 8.5v9.5A1.5 1.5 0 0 0 6.5 19.5h11a1.5 1.5 0 0 0 1.5-1.5V8.5" />
      <path d="M9.5 13h5" />
    </>
  ),
  edit: (
    <>
      <path d="M14.5 5.5 18.5 9.5 9 19H5v-4l9.5-9.5Z" />
      <path d="m12.5 7.5 4 4" />
    </>
  ),
  paperclip: (
    <path d="m20.5 11.5-8.5 8.5a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 1 1 4.7 4.7l-8.5 8.5a1.6 1.6 0 1 1-2.3-2.3l7.8-7.8" />
  ),
  camera: (
    <>
      <path d="M4 8.5h3l1.5-2.5h7L17 8.5h3a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5V10A1.5 1.5 0 0 1 4 8.5Z" />
      <circle cx="12" cy="14" r="3.2" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3.5" width="6" height="10.5" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7" />
    </>
  ),
  brush: (
    <>
      <path d="m14.5 4.5 5 5-9.5 9.5H5v-5l9.5-9.5Z" />
      <path d="M12.5 6.5 17.5 11.5" />
    </>
  ),
  x: <path d="M6 6l12 12M18 6 6 18" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />,
}

export function Icon({ name, size = 20, strokeWidth = 1.9 }: { name: IconName; size?: number; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}
