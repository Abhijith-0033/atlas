/** Rich note content is stored as a ProseMirror JSON document (never as HTML), so nothing user-written is ever injected as markup. */
export interface DocNode {
  type?: string
  text?: string
  content?: DocNode[]
  marks?: { type: string; attrs?: Record<string, unknown> }[]
  attrs?: Record<string, unknown>
}

export const isSafeLink = (href: unknown): href is string => typeof href === 'string' && /^(https?:|mailto:)/i.test(href.trim())

export const EMPTY_DOC: DocNode = { type: 'doc', content: [{ type: 'paragraph' }] }

const BLOCKS = new Set(['paragraph', 'heading', 'listItem', 'taskItem', 'blockquote', 'codeBlock'])

export function parseDoc(json: string | undefined): DocNode | null {
  if (!json) return null
  try {
    const v = JSON.parse(json) as DocNode
    return v && v.type === 'doc' ? v : null
  } catch {
    return null
  }
}

/** Plain-text mirror used for search and list previews. */
export function docToPlainText(json: string | undefined): string {
  const doc = parseDoc(json)
  if (!doc) return ''
  const out: string[] = []
  const walk = (n: DocNode) => {
    if (n.text) out.push(n.text)
    if (n.type === 'hardBreak') out.push('\n')
    n.content?.forEach(walk)
    if (n.type && BLOCKS.has(n.type)) out.push('\n')
  }
  walk(doc)
  return out
    .join('')
    .replace(/\n{2,}/g, '\n')
    .trim()
}

/** Wraps older plain-text notes so they open in the rich editor unchanged. */
export function plainTextToDoc(text: string): DocNode {
  const lines = text.split('\n')
  return {
    type: 'doc',
    content: lines.map((l) => (l ? { type: 'paragraph', content: [{ type: 'text', text: l }] } : { type: 'paragraph' })),
  }
}

/** Drops links with unsafe protocols (for example javascript:) from stored or synced content before it is rendered. */
export function sanitizeDoc(node: DocNode): DocNode {
  return {
    ...node,
    ...(node.marks ? { marks: node.marks.filter((m) => m.type !== 'link' || isSafeLink(m.attrs?.href)) } : {}),
    ...(node.content ? { content: node.content.map(sanitizeDoc) } : {}),
  }
}
