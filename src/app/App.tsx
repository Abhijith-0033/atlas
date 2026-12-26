import { useEffect, useState, type ReactNode } from 'react'
import { useT } from '@/shared/hooks/useT'
import type { MessageKey } from '@/domain/i18n/catalogs'
import { useRecords } from '@/core/queries'
import { AuthProvider, useAuth } from '@/core/auth/AuthProvider'
import { useSync } from '@/core/sync/useSync'
import { ConfirmProvider } from '@/shared/ui/ConfirmDialog'
import { ToastProvider } from '@/shared/ui/Toast'
import { Icon, type IconName } from '@/shared/ui/Icon'
import { SyncBadge } from '@/shared/patterns/SyncBadge'
import { QuickCreateModal } from '@/shared/patterns/QuickCreateModal'
import { InstallPrompt } from '@/shared/patterns/InstallPrompt'
import { goalEntity, habitEntity, noteEntity, taskEntity } from '@/domain/entities'
import { AuthScreen } from '@/features/auth/AuthScreen'
import { RecoveryScreen } from '@/features/auth/RecoveryScreen'
import { HabitsPage } from '@/features/habits/HabitsPage'
import { TasksPage } from '@/features/tasks/TasksPage'
import { VaultProvider } from '@/core/crypto/VaultProvider'
import { NotificationsPage } from '@/features/notifications/NotificationsPage'
import { NotificationSettings } from '@/features/notifications/NotificationSettings'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { useReminderEngine } from '@/features/notifications/useReminderEngine'
import { CalendarPage } from '@/features/calendar/CalendarPage'
import { Modal } from '@/shared/ui/Modal'
import { SearchPalette } from '@/features/search/SearchPalette'
import { useHotkeys } from '@/shared/hooks/useHotkeys'
import { GENERAL_SHORTCUTS, LETTER_TARGETS, PAGE_LETTERS } from './shortcuts'
import { ReportsPage } from '@/features/reports/ReportsPage'
import { GoalsPage } from '@/features/goals/GoalsPage'
import { FocusPage } from '@/features/focus/FocusPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { TodayPage } from '@/features/today/TodayPage'
import { NotesPage } from '@/features/notes/NotesPage'
import { JournalPage } from '@/features/journal/JournalPage'
import { listMyPendingInvites } from '@/core/collab/collabApi'
import { useAppBadge } from '@/shared/hooks/useAppBadge'
import { inView } from '@/domain/tasks/views'
import { toDateKey } from '@/shared/lib/date'
import { useSignOut } from '@/core/auth/useSignOut'
import { useAppSettings } from '@/core/settings/store'
import { NavProvider, type QuickCreateKey } from './nav'

interface PageDef {
  key: string
  labelKey: MessageKey
  icon: IconName
  /** Appears directly in the phone bottom bar (max 3; center FAB + More fill the 5-slot bar). */
  bar?: 'left' | 'right'
  node: ReactNode
}

const PAGES: PageDef[] = [
  { key: 'dashboard', labelKey: 'nav.dashboard', icon: 'home', bar: 'left', node: <DashboardPage /> },
  { key: 'today', labelKey: 'nav.today', icon: 'spark', node: <TodayPage /> },
  { key: 'tasks', labelKey: 'nav.tasks', icon: 'tasks', bar: 'left', node: <TasksPage /> },
  { key: 'notes', labelKey: 'nav.notes', icon: 'notes', bar: 'right', node: <NotesPage /> },
  { key: 'journal', labelKey: 'nav.journal', icon: 'book', node: <JournalPage /> },
  { key: 'habits', labelKey: 'nav.habits', icon: 'habits', node: <HabitsPage /> },
  { key: 'goals', labelKey: 'nav.goals', icon: 'goals', node: <GoalsPage /> },
  { key: 'focus', labelKey: 'nav.focus', icon: 'focus', node: <FocusPage /> },
  { key: 'calendar', labelKey: 'nav.calendar', icon: 'calendar', node: <CalendarPage /> },
  { key: 'reports', labelKey: 'nav.reports', icon: 'reports', node: <ReportsPage /> },
  { key: 'notifications', labelKey: 'nav.notifications', icon: 'notifications', node: <NotificationsPage /> },
  {
    key: 'settings',
    labelKey: 'nav.settings',
    icon: 'settings',
    node: (
      <SettingsPage>
        <NotificationSettings />
      </SettingsPage>
    ),
  },
]

const QUICK_DESTINATIONS: {
  key: string
  label: string
  icon: IconName
  tone: 'mauve' | 'peach' | 'sage' | 'coral'
  createEntity?: QuickCreateKey
}[] = [
  { key: 'tasks', label: 'New Task', icon: 'tasks', tone: 'mauve', createEntity: 'tasks' },
  { key: 'notes', label: 'New Note', icon: 'notes', tone: 'peach', createEntity: 'notes' },
  { key: 'habits', label: 'New Habit', icon: 'habits', tone: 'sage', createEntity: 'habits' },
  { key: 'goals', label: 'New Goal', icon: 'goals', tone: 'coral', createEntity: 'goals' },
  { key: 'journal', label: 'Daily Journal', icon: 'book', tone: 'sage' },
  { key: 'focus', label: 'Start Focus', icon: 'focus', tone: 'mauve' },
  { key: 'calendar', label: 'Calendar', icon: 'calendar', tone: 'peach' },
]

const QUICK_ENTITY_CFG = {
  tasks: taskEntity,
  notes: noteEntity,
  habits: habitEntity,
  goals: goalEntity,
} as const

function Shell() {
  const auth = useAuth()
  const sync = useSync(auth.configured)
  useReminderEngine()
  const unread = useRecords('notifications').filter((n) => !n.read).length
  const overdueCount = useRecords('tasks').filter((task) => inView('overdue', task, toDateKey())).length
  const [inviteCount, setInviteCount] = useState(0)
  useEffect(() => {
    if (!auth.configured || !auth.session) return
    void listMyPendingInvites().then((rows) => setInviteCount(rows.length))
  }, [auth.configured, auth.session])
  const alertTotal = unread + inviteCount
  useAppBadge(alertTotal + overdueCount)
  const fromHash = () => {
    const k = location.hash.slice(1)
    return PAGES.some((p) => p.key === k) ? k : null
  }
  const [key, setKey] = useState(() => fromHash() ?? PAGES[0]!.key)
  const [moreOpen, setMoreOpen] = useState(false)
  const [quickOpen, setQuickOpen] = useState(false)
  const [quickCreate, setQuickCreate] = useState<QuickCreateKey | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  useHotkeys({
    onPalette: () => setPaletteOpen((o) => !o),
    onHelp: () => setHelpOpen(true),
    onGo: (page) => setKey(page),
    targets: LETTER_TARGETS,
  })
  useEffect(() => {
    const on = () => {
      const k = fromHash()
      if (k) setKey(k)
    }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const active = PAGES.find((p) => p.key === key) ?? PAGES[0]!
  const signOut = useSignOut()
  const [settings, saveSettings] = useAppSettings()
  const t = useT()
  useEffect(() => {
    document.documentElement.lang = settings.general.language
  }, [settings.general.language])
  useEffect(() => {
    const r = document.documentElement
    const theme = settings.general.theme
    if (theme === 'system') delete r.dataset.theme
    else r.dataset.theme = theme
    const meta = document.querySelector('meta[name="theme-color"]')
    const bg = getComputedStyle(r).getPropertyValue('--bg').trim()
    if (meta && bg) meta.setAttribute('content', bg)
  }, [settings.general.theme])

  const isDarkNow =
    settings.general.theme === 'dark' ||
    (settings.general.theme === 'system' && typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  const toggleTheme = () =>
    void saveSettings({
      ...settings,
      general: { ...settings.general, theme: isDarkNow ? 'light' : 'dark' },
    })

  const renderNavBtn = (p: PageDef) => (
    <button
      key={p.key}
      type="button"
      className="nav-item"
      data-secondary={p.bar ? undefined : 'true'}
      aria-label={t(p.labelKey)}
      aria-current={p.key === key ? 'page' : undefined}
      onClick={() => setKey(p.key)}
    >
      <Icon name={p.icon} size={20} />
      <span className="nav-label">{t(p.labelKey)}</span>
      {p.key === 'notifications' && alertTotal > 0 && (
        <span className="badge" aria-label={`${alertTotal} unread`}>
          {alertTotal}
        </span>
      )}
      {p.key === 'settings' && sync.conflicts > 0 && (
        <span className="badge" aria-label={`${sync.conflicts} to review`}>
          {sync.conflicts}
        </span>
      )}
    </button>
  )

  const leftBar = PAGES.filter((p) => p.bar === 'left')
  const rightBar = PAGES.filter((p) => p.bar === 'right')
  const restPages = PAGES.filter((p) => !p.bar)

  return (
    <NavProvider
      value={{
        go: (k) => {
          setKey(k)
          setMoreOpen(false)
          setQuickOpen(false)
        },
        create: (entity) => {
          setMoreOpen(false)
          setQuickOpen(false)
          setQuickCreate(entity)
        },
      }}
    >
      <div className="shell">
        <nav className="nav" aria-label="Primary">
          <div className="brand-row">
            <strong className="brand">
              <span className="brand-mark" aria-hidden="true">
                <Icon name="spark" size={18} />
              </span>
              Atlas
            </strong>
          </div>
          <button type="button" className="search-btn" aria-keyshortcuts="Control+K Meta+K" onClick={() => setPaletteOpen(true)}>
            <span className="search-btn-left">
              <Icon name="search" size={16} />
              {t('nav.search')}
            </span>
            <kbd>Ctrl K</kbd>
          </button>

          {leftBar.map(renderNavBtn)}

          <button type="button" className="nav-fab" aria-label="Quick create" aria-haspopup="dialog" onClick={() => setQuickOpen(true)}>
            <Icon name="plus" size={24} strokeWidth={2.4} />
          </button>

          {rightBar.map(renderNavBtn)}
          {restPages.map(renderNavBtn)}

          <button
            type="button"
            className="nav-item more-btn"
            aria-label={t('nav.more')}
            aria-haspopup="dialog"
            aria-current={!active.bar ? 'page' : undefined}
            onClick={() => setMoreOpen(true)}
          >
            <Icon name="user" size={20} />
            {alertTotal + sync.conflicts > 0 && (
              <span className="badge" aria-label="Needs attention">
                {alertTotal + sync.conflicts}
              </span>
            )}
          </button>

          <div className="nav-foot">
            <SyncBadge
              configured={auth.configured}
              status={sync.status}
              pending={sync.pending}
              conflicts={sync.conflicts}
              onRetry={() => void sync.run()}
              onReview={() => setKey('settings')}
            />
            <button type="button" className="nav-item" onClick={toggleTheme} aria-label={isDarkNow ? 'Switch to light theme' : 'Switch to dark theme'}>
              <Icon name={isDarkNow ? 'sun' : 'moon'} size={18} />
              <span className="nav-label">{isDarkNow ? 'Light theme' : 'Dark theme'}</span>
            </button>
            {auth.session && (
              <button type="button" className="nav-item" onClick={() => void signOut('local')}>
                <Icon name="logout" size={18} />
                <span className="nav-label">Sign out</span>
              </button>
            )}
          </div>
        </nav>

        <Modal open={quickOpen} onClose={() => setQuickOpen(false)} labelledBy="quick-title">
          <h2 id="quick-title">Quick create</h2>
          <p className="note" style={{ marginTop: 0 }}>
            Create a new record right away or jump to a workspace view.
          </p>
          <div className="quick-grid">
            {QUICK_DESTINATIONS.map((q) => (
              <button
                key={q.key}
                type="button"
                className={`quick-tile ${q.tone}`}
                onClick={() => {
                  setQuickOpen(false)
                  if (q.createEntity) setQuickCreate(q.createEntity)
                  else setKey(q.key)
                }}
              >
                <Icon name={q.icon} size={20} />
                <span>{q.label}</span>
              </button>
            ))}
          </div>
          <div className="modal-actions">
            <button type="button" className="btn cancel" onClick={() => setQuickOpen(false)}>
              Close
            </button>
          </div>
        </Modal>

        <QuickCreateModal
          cfg={quickCreate ? QUICK_ENTITY_CFG[quickCreate] : null}
          defaults={
            quickCreate === 'tasks'
              ? { priority: settings.tasks.defaultPriority, status: settings.tasks.defaultStatus }
              : undefined
          }
          onClose={() => setQuickCreate(null)}
          onCreated={() => {
            if (quickCreate) setKey(quickCreate)
          }}
        />

        <Modal open={moreOpen} onClose={() => setMoreOpen(false)} labelledBy="more-title">
          <h2 id="more-title">More</h2>
          <div className="more-list">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setMoreOpen(false)
                setPaletteOpen(true)
              }}
            >
              <Icon name="search" size={18} />
              {t('nav.search')}
            </button>
            {restPages.map((p) => (
              <button
                key={p.key}
                type="button"
                className={p.key === key ? 'btn primary' : 'btn'}
                aria-current={p.key === key ? 'page' : undefined}
                onClick={() => {
                  setKey(p.key)
                  setMoreOpen(false)
                }}
              >
                <Icon name={p.icon} size={18} />
                <span>{t(p.labelKey)}</span>
                {p.key === 'notifications' && unread > 0 && <span className="badge">{unread}</span>}
                {p.key === 'settings' && sync.conflicts > 0 && <span className="badge">{sync.conflicts}</span>}
              </button>
            ))}
            {auth.session && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setMoreOpen(false)
                  void signOut('local')
                }}
              >
                <Icon name="logout" size={18} />
                Sign out
              </button>
            )}
          </div>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setMoreOpen(false)}>
              Close
            </button>
          </div>
        </Modal>

        <SearchPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          pages={PAGES.map((p) => ({ key: p.key, label: t(p.labelKey) }))}
        />

        <Modal open={helpOpen} onClose={() => setHelpOpen(false)} labelledBy="help-title">
          <h2 id="help-title">Keyboard shortcuts</h2>
          <dl className="shortcuts">
            {GENERAL_SHORTCUTS.map((s) => (
              <div key={s.keys}>
                <dt>
                  <kbd>{s.keys}</kbd>
                </dt>
                <dd>{s.label}</dd>
              </div>
            ))}
            {PAGES.map(
              (p) =>
                PAGE_LETTERS[p.key] && (
                  <div key={p.key}>
                    <dt>
                      <kbd>g</kbd> then <kbd>{PAGE_LETTERS[p.key]}</kbd>
                    </dt>
                    <dd>Go to {t(p.labelKey)}</dd>
                  </div>
                ),
            )}
          </dl>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setHelpOpen(false)}>
              Close
            </button>
          </div>
        </Modal>

        <main className="main" key={active.key}>
          {active.node}
        </main>
      </div>
    </NavProvider>
  )
}

function Gate() {
  const auth = useAuth()
  if (auth.loading) return null
  if (auth.configured && auth.recovering) return <RecoveryScreen />
  if (auth.configured && !auth.session) return <AuthScreen />
  return (
    <VaultProvider>
      <Shell />
    </VaultProvider>
  )
}

export function App() {
  return (
    <AuthProvider>
      <ConfirmProvider>
        <ToastProvider>
          <Gate />
          <InstallPrompt />
        </ToastProvider>
      </ConfirmProvider>
    </AuthProvider>
  )
}
