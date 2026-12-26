import { readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { confirmExceptions, hardViolations, ratchetViolations } from './architecture-rules'

const BASELINE = new URL('./architecture.baseline.json', import.meta.url)
const found = ratchetViolations()
if (process.env.UPDATE_BASELINE) writeFileSync(BASELINE, JSON.stringify(found, null, 2) + '\n')
const baseline: string[] = JSON.parse(readFileSync(BASELINE, 'utf8'))

describe('architecture rules', () => {
  it('adds no new layering or data-access violations', () => {
    expect(
      found.filter((x) => !baseline.includes(x)),
      'New violations: fix the code. Do not add to the baseline.',
    ).toEqual([])
  })
  it('keeps the baseline honest (fixed items must be removed)', () => {
    expect(
      baseline.filter((x) => !found.includes(x)),
      'Remove these from tools/architecture.baseline.json',
    ).toEqual([])
  })
  it('never uses native dialogs or raw colors', () => {
    expect(hardViolations()).toEqual([])
  })
  it('lets only check-ins skip the edit/delete confirmation (ADR 0003)', () => {
    expect(confirmExceptions()).toEqual(['checkins'])
  })
})
