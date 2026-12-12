import { describe, expect, it } from 'vitest'
import {
  copySubtasksForNextOccurrence,
  MAX_SUBTASKS,
  subtaskProgress
} from './subtasks'

const subtasks = (titles: string[], done = false) =>
  titles.map((title, index) => ({
    id: index + 1,
    itemId: 1,
    title,
    done,
    order: index,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z'
  }))

describe('subtaskProgress', () => {
  it('counts total and done', () => {
    const rows = subtasks(['A', 'B', 'C'])
    rows[0].done = true
    expect(subtaskProgress(rows)).toEqual({ total: 3, done: 1 })
  })

  it('handles an empty checklist', () => {
    expect(subtaskProgress([])).toEqual({ total: 0, done: 0 })
  })
})

describe('copySubtasksForNextOccurrence', () => {
  it('copies titles and order, resets done and id', () => {
    const source = subtasks(['Read', 'Practise'])
    source[0].done = true
    const copies = copySubtasksForNextOccurrence(source, 42)

    expect(copies).toHaveLength(2)
    expect(copies.map((c) => c.title)).toEqual(['Read', 'Practise'])
    expect(copies.map((c) => c.itemId)).toEqual([42, 42])
    expect(copies.map((c) => c.order)).toEqual([0, 1])
    expect(copies.every((c) => c.done === false)).toBe(true)
  })

  it('returns an empty array for an empty source', () => {
    expect(copySubtasksForNextOccurrence([], 42)).toEqual([])
  })

  it('never exceeds the per-item cap', () => {
    const tooMany = subtasks(Array.from({ length: 60 }, (_, i) => `Task ${i}`))
    const copies = copySubtasksForNextOccurrence(tooMany, 42)
    expect(copies).toHaveLength(MAX_SUBTASKS)
  })

  it('preserves insertion order when source is unsorted', () => {
    const source = [
      { ...subtasks(['B'])[0], order: 5 },
      { ...subtasks(['A'])[0], order: 1 }
    ]
    const copies = copySubtasksForNextOccurrence(source, 42)
    expect(copies.map((c) => c.title)).toEqual(['A', 'B'])
  })
})
