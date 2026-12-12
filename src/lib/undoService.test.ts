import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/db'
import type { Item } from '../types'
import {
  clearUndoStack,
  getUndoTop,
  pushUndo,
  snapshotItem,
  undoLast
} from './undoService'

const NOW = '2026-12-01T00:00:00.000Z'

function makeItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 1,
    kind: 'task',
    title: 'Task',
    note: '',
    projectId: null,
    dueDate: null,
    scheduledFor: null,
    done: false,
    completedAt: null,
    nextStep: null,
    watched: false,
    learningStatus: null,
    paused: false,
    reminderAt: null,
    reminderTime: null,
    repeatId: null,
    repeatMissedCount: 0,
    scheduledStart: null,
    durationMin: null,
    habitScheduleType: null,
    habitTargetPerWeek: null,
    habitWeekdays: null,
    pausedUntil: null,
    archived: false,
    syllabusChapterId: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides
  }
}

beforeEach(async () => {
  await db.open()
  await Promise.all([db.items.clear(), db.subtasks.clear(), db.habitLogs.clear()])
  clearUndoStack()
})

afterEach(() => {
  clearUndoStack()
})

describe('undoService', () => {
  it('restores a completed item exactly', async () => {
    const item = makeItem({ id: 1, title: 'Original' })
    await db.items.add(item)
    const snapshot = await snapshotItem(1)
    expect(snapshot).not.toBeNull()
    if (!snapshot) throw new Error('snapshot missing')

    await db.items.update(1, { done: true, completedAt: NOW })
    pushUndo(snapshot)
    expect(getUndoTop()?.label).toBe('Original')

    await undoLast()
    const restored = await db.items.get(1)
    expect(restored?.done).toBe(false)
    expect(restored?.completedAt).toBeNull()
    expect(restored?.title).toBe('Original')
  })

  it('removes the created next occurrence on recurring undo', async () => {
    const item = makeItem({ id: 1, title: 'Daily', dueDate: '2026-12-10', repeatId: 7 })
    await db.items.add(item)
    const snapshot = await snapshotItem(1)
    expect(snapshot).not.toBeNull()
    if (!snapshot) throw new Error('missing')
    snapshot.createdIds = [2]

    await db.items.update(1, { done: true, completedAt: NOW })
    await db.items.add(makeItem({ id: 2, title: 'Daily', dueDate: '2026-12-11', repeatId: 7 }))
    pushUndo(snapshot)
    await undoLast()

    expect(await db.items.get(2)).toBeUndefined()
    expect((await db.items.get(1))?.done).toBe(false)
  })

  it('restores subtasks with a deleted item', async () => {
    await db.items.add(makeItem({ id: 1 }))
    await db.subtasks.add({
      id: 10,
      itemId: 1,
      title: 'Step 1',
      done: false,
      order: 0,
      createdAt: NOW,
      updatedAt: NOW
    })
    const snapshot = await snapshotItem(1)
    expect(snapshot).not.toBeNull()
    if (!snapshot) throw new Error('missing')
    await db.subtasks.where('itemId').equals(1).delete()
    await db.items.delete(1)
    expect(await db.items.get(1)).toBeUndefined()

    pushUndo(snapshot)
    await undoLast()

    expect(await db.items.get(1)).toBeDefined()
    const subtasks = await db.subtasks.where('itemId').equals(1).toArray()
    expect(subtasks).toHaveLength(1)
    expect(subtasks[0].title).toBe('Step 1')
  })

  it('restores a habit toggle', async () => {
    await db.items.add(makeItem({ id: 3, kind: 'habit', title: 'Quran' }))
    const snapshot = await snapshotItem(3)
    expect(snapshot).not.toBeNull()
    if (!snapshot) throw new Error('missing')
    snapshot.habitLogs = [{ habitId: 3, date: '2026-12-01', exists: true }]
    pushUndo(snapshot)
    await undoLast()
    const logs = await db.habitLogs.where('habitId').equals(3).toArray()
    expect(logs).toHaveLength(1)
  })

  it('keeps at most 5 entries and drops the oldest', async () => {
    for (let i = 0; i < 7; i += 1) {
      await db.items.add(makeItem({ id: i + 1, title: `T${i}` }))
    }
    for (let i = 1; i <= 7; i += 1) {
      const snapshot = await snapshotItem(i)
      if (snapshot) pushUndo(snapshot)
    }
    expect(getUndoTop()?.label).toBe('T6')
    expect(await undoLast()).toBe(true)
    expect(getUndoTop()?.label).toBe('T5')
  })

  it('expires entries after the toast window', async () => {
    await db.items.add(makeItem({ id: 1 }))
    const snapshot = await snapshotItem(1)
    expect(snapshot).not.toBeNull()
    if (!snapshot) throw new Error('missing')
    pushUndo(snapshot, 30)
    expect(getUndoTop()).not.toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 60))
    expect(getUndoTop()).toBeNull()
  })
})
