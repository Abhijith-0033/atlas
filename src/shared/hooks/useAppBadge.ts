import { useEffect } from 'react'

type BadgeNavigator = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>
  clearAppBadge?: () => Promise<void>
}

/** Updates the installed PWA icon badge count (overdue tasks + unread alerts) when supported by the browser/OS. */
export function useAppBadge(count: number) {
  useEffect(() => {
    const nav = navigator as BadgeNavigator
    if (count > 0 && typeof nav.setAppBadge === 'function') {
      void nav.setAppBadge(count).catch(() => {})
    } else if (typeof nav.clearAppBadge === 'function') {
      void nav.clearAppBadge().catch(() => {})
    }
  }, [count])
}
