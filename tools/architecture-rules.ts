import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const SRC = fileURLToPath(new URL('../src/', import.meta.url))

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name)
    return e.isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(e.name) && !/\.test\.|\.d\.ts$/.test(e.name) ? [p] : []
  })
}
export const files = () => walk(SRC).map((p) => ({ rel: relative(SRC, p).replace(/\\/g, '/'), text: readFileSync(p, 'utf8') }))

const layerOf = (rel: string) => (rel.startsWith('features/') ? `features:${rel.split('/')[1]}` : rel.split('/')[0]!)
const strip = (p: string) => p.replace(/\.(tsx?|json)$/, '')

/** Value imports only. `import type` is erased at build time and carries no runtime dependency. */
function valueImports(from: string, text: string): string[] {
  const out: string[] = []
  const re = /(?:import|export)\s+(type\s+)?(?:[\w*\s{},]+?)\s+from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g
  for (const m of text.matchAll(re)) {
    if (m[1]) continue
    const spec = m[2] ?? m[3]!
    if (spec.startsWith('@/')) out.push(strip(spec.slice(2)))
    else if (spec.startsWith('.')) out.push(strip(relative(SRC, resolve(dirname(join(SRC, from)), spec)).replace(/\\/g, '/')))
  }
  return out
}

// Direct Dexie writes only (db.table.put, db.table.filter(...).delete, db.table('x').update ...). Engine calls like m.update() are fine.
const WRITE = /\bdb\.(?:table\([^)]*\)|\w+)(?:\.filter\([^;]*?\))?\.(?:put|add|bulkPut|bulkAdd|clear|delete|update)\(/

/** Rules that existing code may still break. Each is tracked in architecture.baseline.json and can only shrink. */
export function ratchetViolations(): string[] {
  const v: string[] = []
  for (const { rel, text } of files()) {
    const layer = layerOf(rel)
    const targets = valueImports(rel, text)
    for (const t of targets) {
      const tl = layerOf(t)
      if (layer === 'shared' && tl.startsWith('features:')) v.push(`shared-imports-feature: ${rel} -> ${t}`)
      if (layer === 'core' && tl.startsWith('features:')) v.push(`core-imports-feature: ${rel} -> ${t}`)
      if (layer.startsWith('features:') && tl.startsWith('features:') && tl !== layer) v.push(`feature-imports-feature: ${rel} -> ${t}`)
      if (['shared', 'app'].includes(layer) || layer.startsWith('features:')) if (t === 'core/db') v.push(`ui-imports-db: ${rel}`)
    }
    if (layer !== 'core' && targets.includes('core/db') && WRITE.test(text)) v.push(`ui-writes-db: ${rel}`)
  }
  return [...new Set(v)].sort()
}

/** Rules with no exceptions. */
export function hardViolations(): string[] {
  const v: string[] = []
  for (const { rel, text } of files()) {
    // domain is pure: it may use only itself, shared/lib and core/config (never React, storage, UI or features)
    if (layerOf(rel) === 'domain')
      for (const t of valueImports(rel, text))
        if (!/^(domain|shared\/lib|core\/config)\//.test(t)) v.push(`domain-imports-outer: ${rel} -> ${t}`)
    if (/\bwindow\.(confirm|alert|prompt)\(|(?<![.\w])(alert|prompt)\(/.test(text)) v.push(`native-dialog: ${rel} (use useConfirm)`)
    if (/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])/.test(text)) v.push(`raw-color: ${rel} (use tokens.css variables)`)
  }
  return v.sort()
}

/** Entities that turn off the edit/delete confirmation. Only ones documented in an ADR may appear here. */
export function confirmExceptions(): string[] {
  const text = files().find((f) => f.rel === 'domain/entities.ts')?.text ?? ''
  return text
    .split('defineEntity(')
    .slice(1)
    .filter((b) => /confirm:\s*\{/.test(b))
    .map((b) => /key:\s*'(\w+)'/.exec(b)?.[1] ?? '?')
    .sort()
}
