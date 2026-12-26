import { CATALOGS, en, type Lang, type MessageKey } from './catalogs'

/** Looks a message up in the chosen language, falls back to English, and fills `{name}` placeholders. */
export function translate(lang: Lang, key: MessageKey, vars?: Record<string, string | number>): string {
  const msg: string = CATALOGS[lang]?.[key] ?? en[key]
  return vars ? msg.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : msg
}

/** Share of English messages that a language translates. Used to be honest about coverage. */
export const coverage = (lang: Lang): number => Math.round((100 * Object.keys(CATALOGS[lang]).length) / Object.keys(en).length)
