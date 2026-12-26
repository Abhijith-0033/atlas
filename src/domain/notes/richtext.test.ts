import { describe, expect, it } from 'vitest'
import { docToPlainText, isSafeLink, parseDoc, plainTextToDoc, sanitizeDoc, type DocNode } from './richtext'

const doc = (content: DocNode[]) => JSON.stringify({ type: 'doc', content })

describe('richtext', () => {
  it('mirrors rich content as plain text for search', () => {
    const json = doc([
      { type: 'heading', content: [{ type: 'text', text: 'Plan' }] },
      {
        type: 'taskList',
        content: [{ type: 'taskItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Book flights' }] }] }],
      },
    ])
    expect(docToPlainText(json)).toBe('Plan\nBook flights')
    expect(docToPlainText('not json')).toBe('')
    expect(docToPlainText(undefined)).toBe('')
  })
  it('round-trips legacy plain text', () => {
    expect(docToPlainText(JSON.stringify(plainTextToDoc('one\n\ntwo')))).toBe('one\ntwo')
    expect(parseDoc(JSON.stringify(plainTextToDoc('x')))?.type).toBe('doc')
    expect(parseDoc('{"type":"other"}')).toBeNull()
  })
  it('allows only web and mail links', () => {
    expect(isSafeLink('https://example.com')).toBe(true)
    expect(isSafeLink('mailto:a@b.co')).toBe(true)
    expect(isSafeLink('javascript:alert(1)')).toBe(false)
    expect(isSafeLink('data:text/html,x')).toBe(false)
  })
  it('strips unsafe links from stored content', () => {
    const bad: DocNode = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'x', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }, { type: 'bold' }] }],
        },
      ],
    }
    expect(sanitizeDoc(bad).content?.[0]?.content?.[0]?.marks).toEqual([{ type: 'bold' }])
  })
})
