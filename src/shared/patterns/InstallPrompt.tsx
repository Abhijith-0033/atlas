import { useEffect, useState } from 'react'
import { Icon } from '@/shared/ui/Icon'
import { Modal } from '@/shared/ui/Modal'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const DISMISS_KEY = 'atlas-install-dismissed-at'
const DISMISS_TTL_MS = 24 * 60 * 60 * 1000 // show again after 24h if dismissed

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true
}

function isIosSafari(): boolean {
  if (typeof window === 'undefined') return false
  const ua = window.navigator.userAgent
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const webkit = /WebKit/i.test(ua)
  const other = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)
  return ios && webkit && !other
}

function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia?.('(max-width: 768px)').matches || /Android|iPhone|iPad|iPod|Mobile/i.test(window.navigator.userAgent)
}

function wasRecentlyDismissed(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY)
    if (!raw) return false
    const ts = Number(raw)
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_TTL_MS
  } catch {
    return false
  }
}

function markDismissed() {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()))
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

/** Shows a rounded popup inviting mobile visitors to install Atlas Workspace as an app (native prompt on Android/Chrome, step guide on iOS Safari). */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [mode, setMode] = useState<'none' | 'native' | 'ios'>('none')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (isStandalone() || wasRecentlyDismissed()) return

    let iosTimer: number | undefined

    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
      setMode('native')
    }

    const onInstalled = () => {
      setDeferred(null)
      setMode('none')
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)

    if (isIosSafari() && isMobileViewport()) {
      iosTimer = window.setTimeout(() => {
        if (!isStandalone() && !wasRecentlyDismissed()) setMode('ios')
      }, 900)
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
      if (iosTimer !== undefined) window.clearTimeout(iosTimer)
    }
  }, [])

  const close = () => {
    markDismissed()
    setMode('none')
  }

  const install = async () => {
    if (!deferred) return
    setBusy(true)
    try {
      await deferred.prompt()
      const choice = await deferred.userChoice
      if (choice.outcome === 'accepted') {
        setDeferred(null)
        setMode('none')
      } else {
        close()
      }
    } catch {
      close()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={mode !== 'none'} onClose={close} labelledBy="install-title">
      <div className="install-hero">
        <span className="install-icon" aria-hidden="true">
          <img src="/pwa-192.png" alt="" width={56} height={56} />
        </span>
        <div>
          <h2 id="install-title" style={{ margin: 0 }}>
            Install Atlas App
          </h2>
          <p className="note" style={{ margin: '4px 0 0' }}>
            {mode === 'ios'
              ? 'Add Atlas to your home screen for a full-screen app experience that works offline.'
              : 'Get instant access from your home screen with offline support and a full-screen app experience.'}
          </p>
        </div>
      </div>

      {mode === 'ios' ? (
        <ol className="install-steps">
          <li>
            Tap the <strong>Share</strong> icon in Safari&apos;s toolbar
          </li>
          <li>
            Scroll down and tap <strong>Add to Home Screen</strong>
          </li>
          <li>
            Tap <strong>Add</strong> in the top-right corner
          </li>
        </ol>
      ) : (
        <ul className="install-perks">
          <li>
            <Icon name="spark" size={16} />
            <span>Opens full screen from your home screen</span>
          </li>
          <li>
            <Icon name="habits" size={16} />
            <span>Fast loading and offline access</span>
          </li>
          <li>
            <Icon name="notifications" size={16} />
            <span>Syncs automatically across your devices</span>
          </li>
        </ul>
      )}

      <div className="modal-actions">
        <button type="button" className="btn" onClick={close}>
          Not now
        </button>
        {mode === 'native' ? (
          <button type="button" className="btn primary" disabled={busy} onClick={() => void install()}>
            <Icon name="download" size={16} />
            {busy ? 'Installing...' : 'Install App'}
          </button>
        ) : (
          <button type="button" className="btn primary" onClick={close}>
            Got it
          </button>
        )}
      </div>
    </Modal>
  )
}
