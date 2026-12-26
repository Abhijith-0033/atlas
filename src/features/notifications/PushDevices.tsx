import { useEffect, useState } from 'react'
import { useAuth } from '@/core/auth/AuthProvider'
import { requestPermission } from '@/core/adapters/browserNotify'
import { currentSubscription, deviceLabel, isIos, isStandalone, pushSupported, subscribe } from '@/core/adapters/push'
import { listDevices, removeDevice, upsertDevice, upsertPrefs, type Device } from '@/core/adapters/pushRepo'
import { useConfirm } from '@/shared/ui/ConfirmDialog'
import { readSettings } from '@/core/settings/notifications'

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export function PushDevices() {
  const auth = useAuth()
  const confirm = useConfirm()
  const [devices, setDevices] = useState<Device[]>([])
  const [mine, setMine] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const refresh = async () => {
    setDevices(await listDevices())
    setMine((await currentSubscription())?.endpoint ?? null)
  }
  useEffect(() => {
    if (auth.session && pushSupported()) refresh().catch(() => setError('Could not load your devices.'))
  }, [auth.session])

  let blocker: string | null = null
  if (!auth.session || !VAPID) blocker = 'Push needs an account and the server setup described in the README.'
  else if (isIos() && !isStandalone())
    blocker =
      'On iPhone, push works only after you add Atlas to your Home Screen (Share, then Add to Home Screen) on iOS 16.4 or later. Open it from there to continue.'
  else if (!pushSupported()) blocker = "This browser doesn't support push notifications."

  const turnOn = async () => {
    setError(null)
    setBusy(true)
    try {
      if ((await requestPermission()) !== 'granted')
        throw new Error('Permission was not granted. Allow notifications for this site and try again.')
      const sub = (await currentSubscription()) ?? (await subscribe(VAPID!))
      await upsertDevice(sub.toJSON(), deviceLabel())
      await upsertPrefs(await readSettings())
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not turn on push.')
    } finally {
      setBusy(false)
    }
  }
  const remove = async (d: Device) => {
    if (!(await confirm({ intent: 'delete', entity: 'device', name: d.label }))) return
    try {
      await removeDevice(d.id)
      if (d.endpoint === mine) await (await currentSubscription())?.unsubscribe()
      await refresh()
    } catch {
      setError('Could not remove that device.')
    }
  }
  return (
    <div>
      <h2>Push to your devices</h2>
      {blocker ? (
        <p className="note">{blocker}</p>
      ) : (
        <>
          <p className="note">
            Reminders are sent by the server even when Atlas is closed. Delivery depends on your browser and phone and is not guaranteed.
          </p>
          {!mine && (
            <button className="btn primary" disabled={busy} onClick={() => void turnOn()}>
              Turn on push on this device
            </button>
          )}
          {error && (
            <p className="err" role="alert">
              {error}
            </p>
          )}
          {devices.map((d) => (
            <div className="row" key={d.id}>
              <div className="grow">
                <strong>{d.label}</strong>
                {d.endpoint === mine && ' (this device)'}
                <div>
                  <small>
                    {d.expired_at
                      ? 'Expired. Turn push on again on that device.'
                      : `Last active ${new Date(d.last_seen).toLocaleDateString()}`}
                  </small>
                </div>
              </div>
              <button className="btn" onClick={() => void remove(d)}>
                Remove
              </button>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
