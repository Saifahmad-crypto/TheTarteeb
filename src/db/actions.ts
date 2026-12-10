import { db } from './db'
import type { Item, ItemKind, LearningStatus, NewItem, Page } from '../types'
import { todayKey } from '../lib/dates'

const nowISO = () => new Date().toISOString()

export async function getMeta(key: string): Promise<string | null> {
  const row = await db.meta.get(key)
  return row?.value ?? null
}

export async function setMeta(key: string, value: string): Promise<void> {
  await db.meta.put({ key, value })
}

export async function ensureFirstUse(): Promise<void> {
  const existing = await db.meta.get('firstUseAt')
  if (!existing) await db.meta.put({ key: 'firstUseAt', value: nowISO() })
}

export function emptyItem(kind: ItemKind, title: string): NewItem {
  const now = nowISO()
  return {
    kind,
    title: title.trim(),
    note: '',
    projectId: null,
    dueDate: null,
    scheduledFor: null,
    done: false,
    completedAt: null,
    nextStep: null,
    watched: false,
    learningStatus: kind === 'learning' ? 'queued' : null,
    paused: false,
    reminderAt: null,
    reminderTime: null,
    createdAt: now,
    updatedAt: now
  }
}

export async function addItem(
  kind: ItemKind,
  title: string,
  extra: Partial<Omit<NewItem, 'kind' | 'title'>> = {}
): Promise<number> {
  return db.items.add({ ...emptyItem(kind, title), ...extra } as Item)
}

export async function updateItem(id: number, patch: Partial<Item>): Promise<void> {
  await db.items.update(id, { ...patch, updatedAt: nowISO() })
}

export async function deleteItem(id: number): Promise<void> {
  await db.transaction('rw', db.items, db.habitLogs, async () => {
    await db.habitLogs.where('habitId').equals(id).delete()
    await db.items.delete(id)
  })
}

export async function deleteProject(id: number): Promise<void> {
  await db.transaction('rw', db.items, async () => {
    await db.items.where('projectId').equals(id).modify({ projectId: null, updatedAt: nowISO() })
    await db.items.delete(id)
  })
}

/** Completing always lands in the Done log; lecture/learning keep their own status in sync. */
export async function completeItem(item: Item): Promise<void> {
  if (item.kind === 'habit' || item.done) return
  await updateItem(item.id, {
    done: true,
    completedAt: nowISO(),
    ...(item.kind === 'lecture' ? { watched: true } : {}),
    ...(item.kind === 'learning' ? { learningStatus: 'done' as LearningStatus } : {})
  })
}

export async function reopenItem(item: Item): Promise<void> {
  await updateItem(item.id, {
    done: false,
    completedAt: null,
    ...(item.kind === 'lecture' ? { watched: false } : {}),
    ...(item.kind === 'learning' ? { learningStatus: 'queued' as LearningStatus } : {})
  })
}

export async function setItemKind(id: number, kind: ItemKind, extra: Partial<Item> = {}): Promise<void> {
  const current = await db.items.get(id)
  const patch: Partial<Item> = {
    kind,
    learningStatus: kind === 'learning' ? 'queued' : null,
    watched: false,
    done: false,
    completedAt: null,
    nextStep: null,
    ...extra
  }
  if (kind === 'habit' || kind === 'project') {
    patch.scheduledFor = null
    patch.projectId = null
  }
  await db.transaction('rw', db.items, db.habitLogs, async () => {
    if (current?.kind === 'habit' && kind !== 'habit') {
      await db.habitLogs.where('habitId').equals(id).delete()
    }
    await db.items.update(id, { ...patch, updatedAt: nowISO() })
  })
}

export async function assignToProject(id: number, projectId: number | null): Promise<void> {
  await updateItem(id, { projectId })
}

const ACTIONABLE: ItemKind[] = ['task', 'deadline', 'lecture', 'learning']

export function isActionable(item: Item): boolean {
  return ACTIONABLE.includes(item.kind)
}

export async function countToday(today: string = todayKey()): Promise<number> {
  return db.items.where('scheduledFor').equals(today).filter((i) => !i.done).count()
}

/** Returns false when Today's 3 are already full. */
export async function scheduleToday(id: number, today: string = todayKey()): Promise<boolean> {
  return db.transaction('rw', db.items, async () => {
    const taken = await db.items
      .where('scheduledFor')
      .equals(today)
      .filter((i) => !i.done)
      .count()
    const item = await db.items.get(id)
    if (!item || item.done) return false
    if (item.scheduledFor === today) return true
    if (taken >= 3) return false
    await db.items.update(id, { scheduledFor: today, updatedAt: nowISO() })
    return true
  })
}

export async function unscheduleToday(id: number): Promise<void> {
  await updateItem(id, { scheduledFor: null })
}

export async function toggleHabit(habitId: number, date: string): Promise<void> {
  await db.transaction('rw', db.habitLogs, async () => {
    const existing = await db.habitLogs.where('[habitId+date]').equals([habitId, date]).first()
    if (existing?.id != null) {
      await db.habitLogs.delete(existing.id)
    } else {
      await db.habitLogs.add({ habitId, date })
    }
  })
}

/** Only one learning item can be active. */
export async function setLearningActive(id: number | null): Promise<void> {
  await db.transaction('rw', db.items, async () => {
    const active = await db.items.where('kind').equals('learning').filter((i) => i.learningStatus === 'active').toArray()
    for (const item of active) {
      if (item.id !== id) await db.items.update(item.id, { learningStatus: 'queued', updatedAt: nowISO() })
    }
    if (id != null) {
      await db.items.update(id, { learningStatus: 'active', updatedAt: nowISO() })
    }
  })
}

export async function setNextStep(projectId: number, nextStep: string): Promise<void> {
  await updateItem(projectId, { nextStep: nextStep.trim() || null })
}

export async function markBackupDone(): Promise<void> {
  await setMeta('lastBackupAt', nowISO())
}

export async function deleteAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.items, db.habitLogs, db.meta, db.sessions, db.namazLogs, db.accounts],
    async () => {
      await db.items.clear()
      await db.habitLogs.clear()
      await db.meta.clear()
      await db.sessions.clear()
      await db.namazLogs.clear()
      await db.accounts.clear()
    }
  )
}

export const PAGE_TITLES: Record<Page, string> = {
  home: 'Tarteeb',
  focus: 'Focus',
  week: 'Hafta',
  later: 'Baad me',
  projects: 'Projects',
  learning: 'Seekhna',
  done: 'Done log',
  settings: 'Settings',
  namaz: 'Namaz',
  accounts: 'Accounts',
  about: 'About'
}
