import { useState, type ReactNode } from 'react'
import { useAppSettings } from '@/core/settings/store'
import { appSettingsSchema } from '@/core/settings/schema'
import { useConfirm } from '@/shared/ui/ConfirmDialog'
import { AppSelect } from '@/shared/ui/AppSelect'
import { Icon } from '@/shared/ui/Icon'
import { ConflictsPanel } from './ConflictsPanel'
import { AccountSettings } from './AccountSettings'
import { SETTING_SECTIONS, getPath, setPath, type SettingItem } from './settingsUi'

const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
  { value: 'system', label: 'System', icon: 'settings' },
] as const

function NumberSetting({ item, value, onCommit }: { item: SettingItem; value: number; onCommit: (n: number) => Promise<string | null> }) {
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const id = `s-${item.path}`
  const commit = async () => {
    if (draft === null) return
    const n = Number(draft)
    if (!Number.isInteger(n) || n < (item.min ?? 0) || n > (item.max ?? Infinity)) {
      setError(`Enter a whole number from ${item.min} to ${item.max}.`)
      return
    }
    setError(await onCommit(n))
    setDraft(null)
  }
  return (
    <div className="field">
      <label htmlFor={id}>{item.label}</label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={item.min}
        max={item.max}
        value={draft ?? String(value)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void commit()
        }}
      />
      {item.hint && <small className="note">{item.hint}</small>}
      {error && (
        <span className="err" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}

export function SettingsPage({ children }: { children?: ReactNode }) {
  const [settings, save] = useAppSettings()
  const confirm = useConfirm()
  const change = async (path: string, value: unknown): Promise<string | null> => {
    const next = appSettingsSchema.safeParse(setPath(settings, path, value))
    if (!next.success) return 'That value is not allowed.'
    await save(next.data)
    return null
  }
  const reset = async () => {
    if (await confirm({ intent: 'reset', entity: 'settings' })) await save(appSettingsSchema.parse({}))
  }
  return (
    <section>
      <h1>Settings</h1>
      <ConflictsPanel />
      {SETTING_SECTIONS.map((s) => (
        <div key={s.title}>
          <h2>{s.title}</h2>
          {s.items.map((item) => {
            const value = getPath(settings, item.path)
            if (item.path === 'general.theme')
              return (
                <div className="field" key={item.path}>
                  <label>{item.label}</label>
                  <div className="theme-toggle" role="group" aria-label="Theme">
                    {THEME_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className="theme-toggle-btn"
                        aria-pressed={value === opt.value}
                        onClick={() => void change(item.path, opt.value)}
                      >
                        <Icon name={opt.icon} size={16} />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )
            if (item.type === 'toggle')
              return (
                <label key={item.path} className="check">
                  <input type="checkbox" checked={Boolean(value)} onChange={(e) => void change(item.path, e.target.checked)} />
                  <span>{item.label}</span>
                </label>
              )
            if (item.type === 'number')
              return <NumberSetting key={item.path} item={item} value={Number(value)} onCommit={(n) => change(item.path, n)} />
            return (
              <div className="field" key={item.path}>
                <label htmlFor={`s-${item.path}`}>{item.label}</label>
                <AppSelect
                  id={`s-${item.path}`}
                  ariaLabel={item.label}
                  value={String(value)}
                  options={(item.options ?? []).map((o) => ({ value: String(o.value), label: o.label }))}
                  onChange={(v) => void change(item.path, item.numeric ? Number(v) : v)}
                />
                {item.hint && <small className="note">{item.hint}</small>}
              </div>
            )
          })}
        </div>
      ))}
      <p>
        <button className="btn" onClick={() => void reset()}>
          Reset all settings
        </button>
      </p>
      <AccountSettings />
      {children}
    </section>
  )
}
