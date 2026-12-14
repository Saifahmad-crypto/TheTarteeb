import type { HomeCardId, HomeLayoutSettings } from '../types'

/** Default Home base-card order (Phase 18b). Module visibility still decides what exists. */
export const DEFAULT_HOME_LAYOUT: HomeLayoutSettings = {
  order: ['todaysThree', 'deadlines', 'habits', 'namaz'],
  hidden: [],
  hideContextualUntil: {}
}

export const HOME_CARD_IDS: HomeCardId[] = ['todaysThree', 'deadlines', 'habits', 'namaz']

export function isHomeCardId(value: string): value is HomeCardId {
  return (HOME_CARD_IDS as string[]).includes(value)
}

/** Move a card one step up (-1) or down (+1) in the order list. */
export function moveHomeCard(order: HomeCardId[], id: HomeCardId, dir: -1 | 1): HomeCardId[] {
  const next = [...order]
  const index = next.indexOf(id)
  const target = index + dir
  if (index < 0 || target < 0 || target >= next.length) return next
  const [moved] = next.splice(index, 1)
  next.splice(target, 0, moved)
  return next
}

/** Move `id` to the position of `targetId` (drag-and-drop reorder). */
export function reorderHomeCard(order: HomeCardId[], id: HomeCardId, targetId: HomeCardId): HomeCardId[] {
  if (id === targetId) return [...order]
  const next = [...order]
  const from = next.indexOf(id)
  const to = next.indexOf(targetId)
  if (from < 0 || to < 0) return next
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

export function normalizeHomeLayout(raw: unknown): HomeLayoutSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<HomeLayoutSettings>
  const seen = new Set<HomeCardId>()
  const order: HomeCardId[] = []
  for (const value of Array.isArray(input.order) ? input.order : []) {
    if (typeof value === 'string' && isHomeCardId(value) && !seen.has(value)) {
      seen.add(value)
      order.push(value)
    }
  }
  for (const id of DEFAULT_HOME_LAYOUT.order) {
    if (!seen.has(id)) order.push(id)
  }
  const hidden: HomeCardId[] = []
  for (const value of Array.isArray(input.hidden) ? input.hidden : []) {
    if (typeof value === 'string' && isHomeCardId(value) && !hidden.includes(value)) {
      hidden.push(value)
    }
  }
  const hideContextualUntil: Record<string, string> = {}
  if (input.hideContextualUntil && typeof input.hideContextualUntil === 'object') {
    for (const [key, value] of Object.entries(input.hideContextualUntil)) {
      if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        hideContextualUntil[key] = value
      }
    }
  }
  return { order, hidden, hideContextualUntil }
}
