import { useEffect, useState } from 'react'
import { useT } from '@/shared/hooks/useT'
import { useAuth } from '@/core/auth/AuthProvider'
import { useSignOut } from '@/core/auth/useSignOut'
import { useVault } from '@/core/crypto/VaultProvider'
import { useEntityMutations } from '@/core/createEntityModule'
import { useRecordSets } from '@/core/queries'
import { clearRecentSearches, rememberSearch, useRecentSearches } from '@/core/recentSearches'
import { useAppSettings } from '@/core/settings/store'
import { noteEntity, taskEntity } from '@/domain/entities'
import { parseQuickAdd, searchAll, type PrivateNote, type ResultKind } from '@/domain/search/search'
import { formatParsedSummary, parseSmartTask } from '@/domain/tasks/smartAdd'
import { toDateKey } from '@/shared/lib/date'
import { useNav } from '@/app/nav'
import { CommandPalette, type PaletteItem } from '@/shared/patterns/CommandPalette'
import { useToast } from '@/shared/ui/Toast'

const KIND_LABEL: Record<ResultKind, string> = {
  task: 'Task',
  subtask: 'Subtask',
  habit: 'Habit',
  note: 'Note',
  folder: 'Folder',
  goal: 'Goal',
  milestone: 'Milestone',
  alert: 'Alert',
  private: 'Private note',
}
const THEMES = ['system', 'light', 'dark'] as const
const KEYS = ['tasks', 'subtasks', 'habits', 'notes', 'folders', 'goals', 'milestones', 'notifications', 'vaultNotes'] as const

interface Props {
  open: boolean
  onClose: () => void
  pages: { key: string; label: string }[]
}

function Inner({ onClose, pages }: Omit<Props, 'open'>) {
  const nav = useNav()
  const t = useT()
  const auth = useAuth()
  const signOut = useSignOut()
  const vault = useVault()
  const toast = useToast()
  const [settings, saveSettings] = useAppSettings()
  const tasks = useEntityMutations(taskEntity)
  const notes = useEntityMutations(noteEntity)
  const recent = useRecentSearches()
  const data = useRecordSets(KEYS)
  const [query, setQuery] = useState('')
  const [privateNotes, setPrivateNotes] = useState<PrivateNote[]>([])
  const { decrypt } = vault
  const unlocked = vault.status === 'unlocked'

  useEffect(() => {
    // private notes are searched locally, in memory, and only while the vault is unlocked
    if (!unlocked || !data) {
      setPrivateNotes([])
      return
    }
    let live = true
    void (async () => {
      const out: PrivateNote[] = []
      for (const r of data.vaultNotes) {
        try {
          out.push({ id: r.id, ...(await decrypt<{ title: string; body: string }>(String(r.cipher))) })
        } catch {
          /* skip unreadable */
        }
      }
      if (live) setPrivateNotes(out)
    })()
    return () => {
      live = false
    }
  }, [unlocked, data, decrypt])

  const q = query.trim().toLowerCase()
  const items: PaletteItem[] = []
  const quick = parseQuickAdd(query)
  if (quick) {
    const parsed = quick.kind === 'task' ? parseSmartTask(quick.title, toDateKey()) : null
    const summary = parsed ? formatParsedSummary(parsed) : ''
    items.push({
      id: 'quick',
      group: 'Create',
      label: `Create ${quick.kind} “${parsed ? parsed.title : quick.title}”`,
      hint: quick.kind === 'task' ? summary || 'Uses your default priority' : undefined,
      run: async () => {
        const rec =
          quick.kind === 'task' && parsed
            ? await tasks.createRecord({
                title: parsed.title,
                dueDate: parsed.dueDate,
                dueTime: parsed.dueTime,
                repeat: parsed.repeat ?? 'none',
                repeatEvery: parsed.repeatEvery,
                reminderOffset: parsed.dueTime ? '30' : 'none',
                priority: parsed.priority ?? settings.tasks.defaultPriority,
                status: settings.tasks.defaultStatus,
              })
            : await notes.createRecord({ title: quick.title })
        toast.push(
          `${quick.kind === 'task' ? 'Task' : 'Note'} added${summary ? ` (${summary})` : ''}`,
          () => void (quick.kind === 'task' ? tasks : notes).discardCreated(rec),
        )
        nav.go(quick.kind === 'task' ? 'tasks' : 'notes')
      },
    })
  }
  const commands: PaletteItem[] = [
    ...pages.map((p) => ({ id: `go-${p.key}`, group: 'Go to', label: `Go to ${p.label}`, run: () => nav.go(p.key) })),
    {
      id: 'theme',
      group: 'Actions',
      label: `Switch theme (now ${settings.general.theme})`,
      run: () =>
        saveSettings({
          ...settings,
          general: { ...settings.general, theme: THEMES[(THEMES.indexOf(settings.general.theme) + 1) % THEMES.length]! },
        }),
    },
    ...(unlocked ? [{ id: 'lock', group: 'Actions', label: 'Lock private notes', run: () => vault.lock() }] : []),
    ...(auth.session
      ? [
          {
            id: 'signout',
            group: 'Actions',
            label: 'Sign out',
            run: async () => {
              await signOut('local')
            },
          },
        ]
      : []),
    ...(recent.length ? [{ id: 'clear-recent', group: 'Actions', label: 'Clear recent searches', run: () => clearRecentSearches() }] : []),
  ]
  items.push(...commands.filter((c) => (q ? c.label.toLowerCase().includes(q) : c.group === 'Go to')).slice(0, 12))
  if (data)
    for (const r of searchAll({ ...data, subtasks: data.subtasks, privateNotes }, query))
      items.push({
        id: `r-${r.kind}-${r.id}`,
        group: 'Results',
        label: r.title,
        hint: [KIND_LABEL[r.kind], r.detail].filter(Boolean).join(' · '),
        run: () => {
          if (r.kind !== 'private') void rememberSearch(query)
          nav.go(r.page)
        },
      })
  if (!q)
    items.push(
      ...recent.map((s) => ({
        id: `recent-${s}`,
        group: 'Recent searches',
        label: s,
        run: () => {
          setQuery(s)
          return 'keep' as const
        },
      })),
    )

  return (
    <CommandPalette
      open
      onClose={onClose}
      query={query}
      onQuery={setQuery}
      items={items}
      placeholder={t('palette.placeholder')}
      emptyText="No results. Try fewer words."
    />
  )
}

/** Mounted only while open, so its data queries and any decryption exist only for as long as the palette does. */
export function SearchPalette({ open, ...rest }: Props) {
  return open ? <Inner {...rest} /> : null
}
