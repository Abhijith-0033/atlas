import { useAppSettings } from '@/core/settings/store'
import { translate } from '@/domain/i18n/translate'
import type { MessageKey } from '@/domain/i18n/catalogs'
import { formatDateKey, formatDateTime, formatTime } from '@/domain/format/dates'
import { formatDay } from '@/shared/lib/date'

/** Translation for the chosen language. Messages not yet translated show in English. */
export function useT() {
  const [s] = useAppSettings()
  return (key: MessageKey, vars?: Record<string, string | number>) => translate(s.general.language, key, vars)
}

/** Dates and times in the user's chosen language and formats. Use these instead of printing raw date strings. */
export function useFormats() {
  const [s] = useAppSettings()
  const { language: locale, dateFormat, timeFormat } = s.general
  return {
    locale,
    date: (key: string) => formatDateKey(key, dateFormat, locale),
    time: (hm: string) => formatTime(hm, timeFormat, locale),
    dateTime: (value: string) => formatDateTime(value, dateFormat, timeFormat, locale),
    /** Long names like "Wednesday, December 9", always in the chosen language. */
    day: (key: string, opts?: Intl.DateTimeFormatOptions) => formatDay(key, opts, locale),
  }
}
