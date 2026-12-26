import { describe, expect, it } from 'vitest'
import { parseAttachmentMeta, baseType, cleanName, kindOf, remotePathFor, validateAttachment } from './attachmentRules'

describe('attachment rules', () => {
  it('classifies files by kind, ignoring codec parameters', () => {
    expect(baseType('Audio/WebM;codecs=opus')).toBe('audio/webm')
    expect([kindOf('image/png'), kindOf('audio/webm;codecs=opus'), kindOf('video/mp4'), kindOf('application/pdf')]).toEqual([
      'image',
      'audio',
      'video',
      'file',
    ])
  })
  it('accepts allowed types within the limit, including recordings', () => {
    expect(validateAttachment({ type: 'image/png', size: 1000 })).toBeNull()
    expect(validateAttachment({ type: 'audio/webm;codecs=opus', size: 1000 })).toBeNull()
  })
  it('rejects SVG, executables and oversized files', () => {
    expect(validateAttachment({ type: 'image/svg+xml', size: 10 })).toMatch(/Supported files/)
    expect(validateAttachment({ type: 'application/x-msdownload', size: 10 })).not.toBeNull()
    expect(validateAttachment({ type: 'video/mp4', size: 2_000_000 }, 1_000_000)).toMatch(/up to 1 MB/)
  })
  it('cleans names', () => {
    expect(cleanName('  Standup  ')).toBe('Standup')
    expect(cleanName('   ')).toBeNull()
    expect(cleanName('x'.repeat(300))).toHaveLength(100)
  })
  it('keeps each user in their own storage folder', () => {
    expect(remotePathFor('u1', 'a1')).toBe('u1/a1')
  })
  it('accepts only well-formed decrypted metadata', () => {
    expect(parseAttachmentMeta({ name: 'scan.pdf', type: 'application/pdf', size: 10 })).toEqual({
      name: 'scan.pdf',
      type: 'application/pdf',
      size: 10,
    })
    expect(parseAttachmentMeta({ name: '', type: 'x', size: 1 })).toBeNull()
    expect(parseAttachmentMeta('nope')).toBeNull()
  })
})
