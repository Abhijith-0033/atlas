import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const root = new URL('../', import.meta.url)
const read = (p: string) => readFileSync(new URL(p, root), 'utf8')

function pngSize(path: string) {
  const b = readFileSync(new URL(path, root))
  expect(b.subarray(1, 4).toString('ascii')).toBe('PNG')
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }
}

describe('install assets', () => {
  const config = read('vite.config.ts')
  const icons = [...config.matchAll(/src: '([^']+)', sizes: '(\d+)x(\d+)'/g)].map((m) => ({ src: m[1]!, w: Number(m[2]), h: Number(m[3]) }))

  it('declares 192 and 512 PNG icons plus a maskable one', () => {
    expect(icons.map((i) => `${i.w}`)).toEqual(expect.arrayContaining(['192', '512']))
    expect(config).toMatch(/purpose: 'maskable'/)
  })
  it('ships every declared PNG at exactly the declared size', () => {
    for (const i of icons.filter((x) => x.src.endsWith('.png'))) {
      expect(existsSync(new URL(`public/${i.src}`, root)), i.src).toBe(true)
      expect(pngSize(`public/${i.src}`)).toEqual({ w: i.w, h: i.h })
    }
  })
  it('has an iPhone home screen icon and the tags that use it', () => {
    expect(pngSize('public/apple-touch-icon.png')).toEqual({ w: 180, h: 180 })
    const html = read('index.html')
    expect(html).toMatch(/rel="apple-touch-icon"/)
    expect(html).toMatch(/apple-mobile-web-app-capable/)
  })
})

describe('security headers', () => {
  const headers = read('public/_headers')
  const csp = /Content-Security-Policy: (.*)/.exec(headers)?.[1] ?? ''
  const directive = (name: string) => new RegExp(`(?:^|; )${name} ([^;]*)`).exec(csp)?.[1]

  it('has a Content Security Policy with no unsafe script sources', () => {
    expect(directive('default-src')).toBe("'self'")
    expect(directive('script-src')).toBe("'self'")
    expect(csp).not.toMatch(/unsafe-eval/)
    expect(directive('script-src')).not.toMatch(/unsafe-inline/)
  })
  it('blocks plugins, framing and base-tag tricks', () => {
    expect(directive('object-src')).toBe("'none'")
    expect(directive('frame-ancestors')).toBe("'none'")
    expect(directive('base-uri')).toBe("'self'")
  })
  it('only lets the app talk to itself and Supabase', () => {
    expect(directive('connect-src')).toBe("'self' https://*.supabase.co wss://*.supabase.co")
  })
  it('sets the other standard protections and never caches the service worker', () => {
    for (const h of ['X-Content-Type-Options: nosniff', 'Referrer-Policy:', 'Permissions-Policy:', 'Strict-Transport-Security:'])
      expect(headers).toContain(h)
    expect(headers).toMatch(/\/sw\.js\n\s+Cache-Control: no-cache/)
  })
})
