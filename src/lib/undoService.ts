import { db } from '../db/db'
import type { GuitarItem, Item, MoneyEntry, Note, RamadanDay, RamadanNight, RamadanSeason, Subtask } from '../types'

export type UndoableKind =
  | 'complete'
  | 'uncomplete'
  | 'delete'
  | 'move'
  | 'schedule'
  | 'unschedule'
  | 'habit'
  | 'prayer'
  | 'subtask-delete'
  | 'park'

export interface UndoSnapshot {
  label: string
  /** Item rows to restore exactly (by id; re-added when missing). */
  items: Item[]
  /** Subtasks belonging to restored items. */
  subtasks: Subtask[]
  /** Extra item ids created by the action that undo must remove (recurring next occurrence). */
  createdIds: number[]
  /** Habit logs / prayer marks restored by (habitId|date) / (date:prayer). */
  habitLogs?: Array<{ habitId: number; date: string; exists: boolean }>
  prayerMarks?: Array<{ key: string; status: string | null }>
  /** Money entries to restore (by id; re-added when missing). */
  moneyEntries?: MoneyEntry[]
  /** Money entry ids created by the action that undo must remove. */
  moneyCreatedIds?: number[]
  /** Ramadan rows to restore exactly. `before: null` means delete. */
  ramadanDays?: Array<{ date: string; before: RamadanDay | null }>
  ramadanNights?: Array<{ id: string; before: RamadanNight | null }>
  ramadanSeasons?: Array<{ id: string; before: RamadanSeason | null }>
  /** Notes to restore exactly (by id; re-added when missing). */
  notes?: Note[]
  /** Note ids created by the action that undo must remove. */
  noteCreatedIds?: number[]
  /** Guitar items to restore exactly (by id; re-added when missing). */
  guitarItems?: GuitarItem[]
  /** Guitar item ids created by the action that undo must remove. */
  guitarItemCreatedIds?: number[]
}

/** Captures an item plus its subtasks for exact restore. */
export async function snapshotItem(itemId: number): Promise<UndoSnapshot | null> {
  const item = await db.items.get(itemId)
  if (!item) return null
  const subtasks = await db.subtasks.where('itemId').equals(itemId).toArray()
  return { label: item.title, items: [item], subtasks, createdIds: [] }
}

/** Restores a snapshot exactly: upserts items + subtasks, deletes created rows. */
export async function restoreSnapshot(snapshot: UndoSnapshot): Promise<void> {
  await db.transaction(
    'rw',
    [db.items, db.subtasks, db.moneyEntries, db.ramadanDays, db.ramadanNights, db.ramadanSeasons, db.notes, db.guitarItems],
    async () => {
      for (const id of snapshot.createdIds) {
        await db.subtasks.where('itemId').equals(id).delete()
        await db.items.delete(id)
      }
      for (const item of snapshot.items) {
        await db.items.put(item)
      }
      for (const subtask of snapshot.subtasks) {
        await db.subtasks.put(subtask)
      }
      for (const id of snapshot.moneyCreatedIds ?? []) {
        await db.moneyEntries.delete(id)
      }
      for (const entry of snapshot.moneyEntries ?? []) {
        await db.moneyEntries.put(entry)
      }
      for (const change of snapshot.ramadanDays ?? []) {
        if (change.before) await db.ramadanDays.put(change.before)
        else await db.ramadanDays.delete(change.date)
      }
      for (const change of snapshot.ramadanNights ?? []) {
        if (change.before) await db.ramadanNights.put(change.before)
        else await db.ramadanNights.delete(change.id)
      }
      for (const change of snapshot.ramadanSeasons ?? []) {
        if (change.before) await db.ramadanSeasons.put(change.before)
        else await db.ramadanSeasons.delete(change.id)
      }
      for (const id of snapshot.noteCreatedIds ?? []) {
        await db.notes.delete(id)
      }
      for (const note of snapshot.notes ?? []) {
        await db.notes.put(note)
      }
      for (const id of snapshot.guitarItemCreatedIds ?? []) {
        await db.guitarItems.delete(id)
      }
      for (const item of snapshot.guitarItems ?? []) {
        await db.guitarItems.put(item)
      }
    }
  )
  // Habit undo: re-toggle the same habit for its logged date.
  if (snapshot.habitLogs) {
    for (const entry of snapshot.habitLogs) {
      const { toggleHabit } = await import('../db/actions')
      if (entry.exists) await toggleHabit(entry.habitId, entry.date ?? '')
    }
  }
}

/** A tiny in-memory undo stack (latest 5), shown via a single toast. */
const STACK_LIMIT = 5

type Listener = () => void

interface StackEntry {
  snapshot: UndoSnapshot
  timer: number | null
}

const stack: StackEntry[] = []
const listeners = new Set<Listener>()

function notify(): void {
  for (const listener of listeners) listener()
}

export function subscribeUndo(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getUndoTop(): UndoSnapshot | null {
  return stack[stack.length - 1]?.snapshot ?? null
}

export function pushUndo(snapshot: UndoSnapshot, timeoutMs = 8000): void {
  const entry: StackEntry = { snapshot, timer: null }
  entry.timer = setTimeout(() => {
    const index = stack.indexOf(entry)
    if (index >= 0) stack.splice(index, 1)
    notify()
  }, timeoutMs) as unknown as number
  stack.push(entry)
  while (stack.length > STACK_LIMIT) {
    const dropped = stack.shift()
    if (dropped?.timer != null) clearTimeout(dropped.timer)
  }
  notify()
}

export async function undoLast(): Promise<boolean> {
  const entry = stack.pop()
  if (!entry) return false
  if (entry.timer != null) clearTimeout(entry.timer)
  notify()
  await restoreSnapshot(entry.snapshot)
  return true
}

export function clearUndoStack(): void {
  for (const entry of stack) {
    if (entry.timer != null) clearTimeout(entry.timer)
  }
  stack.length = 0
  notify()
}
