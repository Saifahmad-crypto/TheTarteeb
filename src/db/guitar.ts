import { db } from './db'
import { parseBulkPaste } from '../lib/guitar'
import { pushUndo, type UndoSnapshot } from '../lib/undoService'
import type {
  GuitarCourse,
  GuitarItem,
  GuitarItemStatus,
  GuitarItemType
} from '../types'

function nowISO(): string {
  return new Date().toISOString()
}

export async function createCourse(input: {
  name: string
  provider?: string
  url?: string
}): Promise<number> {
  const now = nowISO()
  return db.guitarCourses.add({
    name: input.name.trim().slice(0, 200),
    provider: (input.provider ?? '').trim().slice(0, 200),
    url: (input.url ?? '').trim().slice(0, 500),
    archived: false,
    currentItemId: null,
    createdAt: now,
    updatedAt: now
  } as GuitarCourse)
}

export async function updateCourse(id: number, patch: Partial<GuitarCourse>): Promise<void> {
  await db.guitarCourses.update(id, { ...patch, updatedAt: nowISO() })
}

export async function archiveCourse(id: number): Promise<void> {
  await db.guitarCourses.update(id, { archived: true, updatedAt: nowISO() })
}

export async function deleteCourseCascade(id: number): Promise<void> {
  await db.transaction(
    'rw',
    [db.guitarCourses, db.guitarGrades, db.guitarModules, db.guitarItems, db.practiceLogs],
    async () => {
      const itemIds = (await db.guitarItems.where('courseId').equals(id).toArray()).map((i) => i.id!)
      for (const itemId of itemIds) {
        await db.practiceLogs.where('itemId').equals(itemId).delete()
      }
      await db.practiceLogs.where('moduleId').anyOf(
        (await db.guitarModules.where('courseId').equals(id).toArray()).map((m) => m.id!)
      ).delete()
      await db.guitarItems.where('courseId').equals(id).delete()
      await db.guitarModules.where('courseId').equals(id).delete()
      await db.guitarGrades.where('courseId').equals(id).delete()
      await db.guitarCourses.delete(id)
    }
  )
}

export async function createGrade(courseId: number, title: string): Promise<number> {
  const existing = await db.guitarGrades.where('courseId').equals(courseId).count()
  return db.guitarGrades.add({ courseId, title: title.trim().slice(0, 200), order: existing })
}

export async function createModule(
  courseId: number,
  gradeId: number | null,
  title: string
): Promise<number> {
  const siblings = await db.guitarModules.where('courseId').equals(courseId).toArray()
  const order = siblings.filter((m) => m.gradeId === gradeId).length
  return db.guitarModules.add({
    courseId,
    gradeId,
    title: title.trim().slice(0, 200),
    order,
    done: false,
    checklist: [],
    note: ''
  })
}

export async function renameModule(id: number, title: string): Promise<void> {
  await db.guitarModules.update(id, { title: title.trim().slice(0, 200) })
}

export async function setModuleDone(id: number, done: boolean): Promise<void> {
  await db.guitarModules.update(id, { done })
}

export async function setModuleNote(id: number, note: string): Promise<void> {
  await db.guitarModules.update(id, { note: note.slice(0, 2000) })
}

export async function addChecklistRow(moduleId: number, text: string): Promise<void> {
  const mod = await db.guitarModules.get(moduleId)
  if (!mod) return
  const row = { id: `row-${Date.now()}`, text: text.trim().slice(0, 200), done: false }
  await db.guitarModules.update(moduleId, { checklist: [...mod.checklist, row] })
}

export async function toggleChecklistRow(moduleId: number, rowId: string, done: boolean): Promise<void> {
  const mod = await db.guitarModules.get(moduleId)
  if (!mod) return
  await db.guitarModules.update(moduleId, {
    checklist: mod.checklist.map((r) => (r.id === rowId ? { ...r, done } : r))
  })
}

export async function removeChecklistRow(moduleId: number, rowId: string): Promise<void> {
  const mod = await db.guitarModules.get(moduleId)
  if (!mod) return
  await db.guitarModules.update(moduleId, {
    checklist: mod.checklist.filter((r) => r.id !== rowId)
  })
}

async function nextItemOrder(moduleId: number): Promise<number> {
  return db.guitarItems.where('moduleId').equals(moduleId).count()
}

export async function createItem(input: {
  courseId: number
  gradeId: number | null
  moduleId: number
  title: string
  type: GuitarItemType
  url?: string
  targetBpm?: number | null
}): Promise<number> {
  return db.guitarItems.add({
    courseId: input.courseId,
    gradeId: input.gradeId,
    moduleId: input.moduleId,
    title: input.title.trim().slice(0, 200),
    type: input.type,
    status: 'notStarted',
    url: (input.url ?? '').trim().slice(0, 500),
    targetBpm: input.targetBpm ?? null,
    order: await nextItemOrder(input.moduleId)
  } as GuitarItem)
}

export async function updateGuitarItem(
  id: number,
  patch: Partial<Pick<GuitarItem, 'title' | 'type' | 'url' | 'targetBpm' | 'status'>>
): Promise<void> {
  await db.guitarItems.update(id, patch)
}

export async function setItemStatus(id: number, status: GuitarItemStatus): Promise<void> {
  await db.guitarItems.update(id, { status })
}

async function swapOrders(
  table: 'modules' | 'items',
  id: number,
  direction: -1 | 1
): Promise<void> {
  type Row = { id?: number; order: number; courseId?: number; gradeId?: number | null; moduleId?: number }
  let self: Row | undefined
  let siblings: Row[]
  if (table === 'modules') {
    const rows = await db.guitarModules.toArray()
    self = rows.find((r) => r.id === id)
    if (!self) return
    siblings = rows
      .filter((r) => r.courseId === self!.courseId && r.gradeId === self!.gradeId)
      .sort((a, b) => a.order - b.order)
  } else {
    const rows = await db.guitarItems.toArray()
    self = rows.find((r) => r.id === id)
    if (!self) return
    siblings = rows
      .filter((r) => r.moduleId === self!.moduleId)
      .sort((a, b) => a.order - b.order)
  }
  const index = siblings.findIndex((r) => r.id === id)
  const other = siblings[index + direction]
  if (!other) return
  const dbTable = table === 'modules' ? db.guitarModules : db.guitarItems
  await db.transaction('rw', dbTable, async () => {
    await dbTable.update(self!.id!, { order: other.order })
    await dbTable.update(other.id!, { order: self!.order })
  })
}

export async function moveModule(id: number, direction: -1 | 1): Promise<void> {
  await swapOrders('modules', id, direction)
}

export async function moveItem(id: number, direction: -1 | 1): Promise<void> {
  await swapOrders('items', id, direction)
}

export async function snapshotGuitarItem(itemId: number): Promise<UndoSnapshot | null> {
  const item = await db.guitarItems.get(itemId)
  if (!item) return null
  return {
    label: item.title,
    items: [],
    subtasks: [],
    createdIds: [],
    guitarItems: [item],
    guitarItemCreatedIds: []
  }
}

export async function deleteGuitarItemWithUndo(itemId: number): Promise<void> {
  const snapshot = await snapshotGuitarItem(itemId)
  await db.transaction('rw', db.guitarItems, db.practiceLogs, async () => {
    await db.practiceLogs.where('itemId').equals(itemId).delete()
    await db.guitarItems.delete(itemId)
  })
  const course = snapshot?.guitarItems?.[0]
  if (course && course.courseId != null) {
    const current = await db.guitarCourses.get(course.courseId)
    if (current?.currentItemId === itemId) {
      await db.guitarCourses.update(course.courseId, { currentItemId: null, updatedAt: nowISO() })
    }
  }
  if (snapshot) pushUndo(snapshot)
}

export async function setCurrentItem(courseId: number, itemId: number | null): Promise<void> {
  await db.guitarCourses.update(courseId, { currentItemId: itemId, updatedAt: nowISO() })
}

/** Advance the "I am here" pointer and optionally mark earlier items Comfortable. */
export async function setCurrentItemWithCatchUp(
  courseId: number,
  itemId: number,
  catchUpIds: readonly number[]
): Promise<void> {
  await db.transaction('rw', db.guitarCourses, db.guitarItems, async () => {
    for (const id of catchUpIds) {
      await db.guitarItems.update(id, { status: 'comfortable' })
    }
    await db.guitarCourses.update(courseId, { currentItemId: itemId, updatedAt: nowISO() })
  })
}

/** Creates modules/items from a bulk-paste parse under a chosen grade/module. */
export async function bulkCreate(
  courseId: number,
  gradeId: number | null,
  targetModuleId: number | null,
  parsed: ReturnType<typeof parseBulkPaste>
): Promise<{ modules: number; items: number }> {
  let modulesCreated = 0
  let itemsCreated = 0
  await db.transaction(
    'rw',
    [db.guitarModules, db.guitarItems],
    async () => {
      for (const mod of parsed.modules) {
        let moduleId = targetModuleId
        if (mod.title) {
          moduleId = await createModule(courseId, gradeId, mod.title)
          modulesCreated += 1
        }
        if (moduleId == null) continue
        for (const entry of mod.items) {
          await createItem({
            courseId,
            gradeId,
            moduleId,
            title: entry.title,
            type: entry.type
          })
          itemsCreated += 1
        }
      }
    }
  )
  return { modules: modulesCreated, items: itemsCreated }
}

export async function addPracticeLog(input: {
  date: string
  minutes: number
  itemId?: number | null
  moduleId?: number | null
  bpm?: number | null
  metricLabel?: string
  metricValue?: number | null
  metricUnit?: string
  note?: string
}): Promise<number> {
  return db.practiceLogs.add({
    date: input.date,
    minutes: Math.max(0, Math.round(input.minutes)),
    itemId: input.itemId ?? null,
    moduleId: input.moduleId ?? null,
    bpm: input.bpm ?? null,
    metricLabel: (input.metricLabel ?? '').trim().slice(0, 60),
    metricValue: input.metricValue ?? null,
    metricUnit: (input.metricUnit ?? '').trim().slice(0, 20),
    note: (input.note ?? '').slice(0, 500),
    createdAt: nowISO()
  })
}
