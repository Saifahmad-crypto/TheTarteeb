import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyBadge, badgeCount, badgeSupported, msUntilMidnight } from './badge'
import type { Item, ItemKind } from '../types'

function item(overrides: Partial<Item> = {}): Item {
  return {
    id: 1,
    kind: 'task',
    title: 'x',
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
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    repeatId: null,
    repeatMissedCount: 0,
    ...overrides
  } as unknown as Item
}

const TODAY = '2026-12-13'

describe('badgeCount', () => {
  it('counts overdue and due-today tasks and deadlines', () => {
    const items = [
      item({ id: 1, kind: 'deadline', dueDate: '2026-12-12' }),
      item({ id: 2, kind: 'deadline', dueDate: TODAY }),
      item({ id: 3, kind: 'task', scheduledFor: TODAY }),
      item({ id: 4, kind: 'task', dueDate: '2026-12-20' }),
      item({ id: 5, kind: 'task', scheduledFor: '2026-12-14' })
    ]
    expect(badgeCount(items, TODAY)).toBe(3)
  })

  it('never counts done items or other kinds (habits, projects, lectures, learning)', () => {
    const kinds: ItemKind[] = ['habit', 'project', 'lecture', 'learning']
    const items = [
      item({ id: 1, done: true, dueDate: '2026-12-01', scheduledFor: TODAY }),
      ...kinds.map((kind, i) => item({ id: i + 2, kind, dueDate: '2026-12-01', scheduledFor: TODAY }))
    ]
    expect(badgeCount(items, TODAY)).toBe(0)
  })

  it('counts an overdue item once even if also scheduled today', () => {
    expect(badgeCount([item({ dueDate: '2026-12-01', scheduledFor: TODAY })], TODAY)).toBe(1)
  })
})

describe('applyBadge with a mocked Badging API', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function mockNavigator(setAppBadge?: ReturnType<typeof vi.fn>, clearAppBadge?: ReturnType<typeof vi.fn>) {
    vi.stubGlobal('navigator', {
      ...(setAppBadge ? { setAppBadge } : {}),
      ...(clearAppBadge ? { clearAppBadge } : {})
    })
  }

  it('sets the count when enabled and positive', async () => {
    const setAppBadge = vi.fn(async () => {})
    const clearAppBadge = vi.fn(async () => {})
    mockNavigator(setAppBadge, clearAppBadge)
    expect(badgeSupported()).toBe(true)
    await applyBadge(4, true)
    expect(setAppBadge).toHaveBeenCalledWith(4)
    expect(clearAppBadge).not.toHaveBeenCalled()
  })

  it('clears at zero and when disabled', async () => {
    const setAppBadge = vi.fn(async () => {})
    const clearAppBadge = vi.fn(async () => {})
    mockNavigator(setAppBadge, clearAppBadge)
    await applyBadge(0, true)
    await applyBadge(7, false)
    expect(clearAppBadge).toHaveBeenCalledTimes(2)
    expect(setAppBadge).not.toHaveBeenCalled()
  })

  it('is a no-op without the Badging API', async () => {
    mockNavigator()
    expect(badgeSupported()).toBe(false)
    await expect(applyBadge(3, true)).resolves.toBeUndefined()
  })

  it('swallows API rejections', async () => {
    mockNavigator(vi.fn(async () => Promise.reject(new Error('not installed'))), vi.fn(async () => {}))
    await expect(applyBadge(2, true)).resolves.toBeUndefined()
  })
})

describe('msUntilMidnight', () => {
  it('returns the span to the next local midnight', () => {
    expect(msUntilMidnight(new Date(2026, 11, 13, 0, 0, 0, 0))).toBe(24 * 60 * 60 * 1000)
    expect(msUntilMidnight(new Date(2026, 11, 13, 23, 59, 59, 0))).toBe(1000)
    expect(msUntilMidnight(new Date(2026, 11, 13, 12, 0, 0, 0))).toBe(12 * 60 * 60 * 1000)
  })
})
