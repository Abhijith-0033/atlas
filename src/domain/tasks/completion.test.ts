import { describe, expect, it } from 'vitest'
import { taskEntity } from '../entities'

const derive = taskEntity.derive!

describe('task completion time', () => {
  it('stamps the moment a task becomes completed', () => {
    expect(derive({ status: 'completed' }, { status: 'not_started' }, 1000)).toEqual({ completedAt: 1000 })
    expect(derive({ status: 'completed' }, undefined, 1000)).toEqual({ completedAt: 1000 })
  })
  it('keeps the original time when a completed task is edited', () => {
    expect(derive({ status: 'completed' }, { status: 'completed', completedAt: 500 }, 9000)).toEqual({ completedAt: 500 })
  })
  it('clears it when a task is reopened', () => {
    expect(derive({ status: 'in_progress' }, { status: 'completed', completedAt: 500 }, 9000)).toEqual({ completedAt: undefined })
  })
})
