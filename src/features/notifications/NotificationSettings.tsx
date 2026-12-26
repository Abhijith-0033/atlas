import { useState } from 'react'
import { z } from 'zod'
import { notify, permissionState, requestPermission } from '@/core/adapters/browserNotify'
import { useEntityMutations } from '@/core/createEntityModule'
import { notificationEntity } from '@/domain/entities'
import { PushDevices } from './PushDevices'
import { useNotificationSettings } from '@/core/settings/notifications'
import { TimePicker } from '@/shared/ui/TimePicker'

function Check({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  )
}
function Time({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = `t-${label}`
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <TimePicker
        id={id}
        ariaLabel={label}
        value={value}
        onChange={(v) =>
          z
            .string()
            .regex(/^\d{2}:\d{2}$/)
            .safeParse(v).success && onChange(v)
        }
      />
    </div>
  )
}

export function NotificationSettings() {
  const [s, save] = useNotificationSettings()
  const m = useEntityMutations(notificationEntity)
  const [perm, setPerm] = useState(permissionState())
  const enableBrowser = async () => {
    const p = await requestPermission()
    setPerm(p)
    await save({ ...s, browser: p === 'granted' })
  }
  const test = async () => {
    await m.createRecord({
      category: 'system',
      kind: 'test',
      title: 'Test notification',
      body: 'Notifications are working.',
      key: `test:${Date.now()}`,
      read: false,
    })
    if (s.browser) await notify('Test notification', 'Notifications are working.', 'test')
  }
  return (
    <section>
      <h1>Settings</h1>
      <h2>Notifications</h2>
      <Check label="Turn on reminders" checked={s.enabled} onChange={(enabled) => void save({ ...s, enabled })} />
      <Check
        label="Task reminders"
        checked={s.categories.task}
        disabled={!s.enabled}
        onChange={(task) => void save({ ...s, categories: { ...s.categories, task } })}
      />
      <Check
        label="Habit reminders"
        checked={s.categories.habit}
        disabled={!s.enabled}
        onChange={(habit) => void save({ ...s, categories: { ...s.categories, habit } })}
      />
      <Time label="Send task reminders from" value={s.summaryTime} onChange={(summaryTime) => void save({ ...s, summaryTime })} />
      <Check label="Quiet hours" checked={s.quiet.enabled} onChange={(enabled) => void save({ ...s, quiet: { ...s.quiet, enabled } })} />
      {s.quiet.enabled && (
        <>
          <Time label="Quiet from" value={s.quiet.start} onChange={(start) => void save({ ...s, quiet: { ...s.quiet, start } })} />
          <Time label="Quiet until" value={s.quiet.end} onChange={(end) => void save({ ...s, quiet: { ...s.quiet, end } })} />
        </>
      )}
      <h2>This device</h2>
      {perm === 'unsupported' && <p>This browser can't show notifications. Reminders still appear in the Alerts list.</p>}
      {perm === 'denied' && <p>Notifications are blocked for this site. Allow them in your browser or phone settings, then come back.</p>}
      {perm !== 'unsupported' && perm !== 'denied' && (
        <Check
          label="Also show reminders as device notifications"
          checked={s.browser && perm === 'granted'}
          onChange={(on) => (on ? void enableBrowser() : void save({ ...s, browser: false }))}
        />
      )}
      <p className="note">
        Device notifications appear while Atlas is open or recently active. Delivery when the app is closed needs the server push phase. On
        iPhone, add Atlas to your Home Screen first.
      </p>
      <button className="btn" onClick={() => void test()}>
        Send a test notification
      </button>
      <PushDevices />
    </section>
  )
}
