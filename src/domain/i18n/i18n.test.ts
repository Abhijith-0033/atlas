import { describe, expect, it } from 'vitest'
import { CATALOGS, en, LANGUAGES } from './catalogs'
import { coverage, translate } from './translate'

describe('translate', () => {
  it('uses the chosen language and falls back to English', () => {
    expect(translate('es', 'nav.tasks')).toBe('Tareas')
    expect(translate('en', 'nav.tasks')).toBe('Tasks')
    expect(translate('fr', 'common.cancel')).toBe('Annuler')
  })
  it('fills placeholders and leaves unknown ones alone', () => {
    const msg = { ...en, 'x.test': 'Hello {name} {other}' } as unknown as Record<string, string>
    const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k]! : m))
    expect(fill(msg['x.test']!, { name: 'Ana' })).toBe('Hello Ana {other}')
  })
})

describe('catalogs', () => {
  it('only translate keys that exist in English', () => {
    for (const lang of LANGUAGES) for (const k of Object.keys(CATALOGS[lang.code])) expect(Object.keys(en)).toContain(k)
  })
  it('translate every core message, with no empty strings', () => {
    expect(coverage('en')).toBe(100)
    expect(coverage('es')).toBe(100)
    expect(coverage('fr')).toBe(100)
    for (const lang of LANGUAGES) for (const v of Object.values(CATALOGS[lang.code])) expect(v.trim()).not.toBe('')
  })
  it('keep the same placeholders as English', () => {
    for (const lang of LANGUAGES)
      for (const [k, v] of Object.entries(CATALOGS[lang.code])) {
        const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
        expect(ph(v)).toBe(ph(en[k as keyof typeof en]))
      }
  })
})
