import { db } from './db'
import { attachNote as attachPure, detachNote as detachPure, NOTE_BODY_MAX } from '../lib/notes'
import { pushUndo, type UndoSnapshot } from '../lib/undoService'
import type { Item, Note, NoteParentType } from '../types'

function nowISO(): string {
  return new Date().toISOString()
}

export async function createNote(input: {
  title?: string
  body?: string
  parentType?: NoteParentType | null
  parentId?: number | null
  pinned?: boolean
}): Promise<number> {
  const now = nowISO()
  const parentId = input.parentId ?? null
  return db.notes.add({
    title: (input.title ?? '').slice(0, 500),
    body: (input.body ?? '').slice(0, NOTE_BODY_MAX),
    parentType: parentId == null ? null : (input.parentType ?? null),
    parentId,
    pinned: input.pinned === true,
    createdAt: now,
    updatedAt: now
  } as Note)
}

export async function updateNote(
  id: number,
  patch: Partial<Pick<Note, 'title' | 'body' | 'pinned' | 'parentType' | 'parentId'>>
): Promise<string> {
  const stamp = nowISO()
  const clean: Partial<Note> = { updatedAt: stamp }
  if (patch.title !== undefined) clean.title = patch.title.slice(0, 500)
  if (patch.body !== undefined) clean.body = patch.body.slice(0, NOTE_BODY_MAX)
  if (patch.pinned !== undefined) clean.pinned = patch.pinned
  if (patch.parentType !== undefined) clean.parentType = patch.parentId == null ? null : patch.parentType
  if (patch.parentId !== undefined) clean.parentId = patch.parentId
  await db.notes.update(id, clean)
  return stamp
}

export async function deleteNote(id: number): Promise<void> {
  await db.notes.delete(id)
}

export async function setNotePinned(id: number, pinned: boolean): Promise<void> {
  await db.notes.update(id, { pinned, updatedAt: nowISO() })
}

export async function attachNoteById(
  id: number,
  parentType: NoteParentType | null,
  parentId: number | null
): Promise<void> {
  const note = await db.notes.get(id)
  if (!note) return
  const next = attachPure(note, parentType, parentId, nowISO())
  await db.notes.update(id, { parentType: next.parentType, parentId: next.parentId, updatedAt: next.updatedAt })
}

export async function detachNoteById(id: number): Promise<void> {
  const note = await db.notes.get(id)
  if (!note) return
  const next = detachPure(note, nowISO())
  await db.notes.update(id, { parentType: null, parentId: null, updatedAt: next.updatedAt })
}

export async function notesForParent(parentType: NoteParentType, parentId: number): Promise<Note[]> {
  return db.notes.where('[parentType+parentId]').equals([parentType, parentId]).toArray()
}

/** Detach every note attached to a parent that is being deleted. */
export async function detachNotesOfParent(parentType: NoteParentType, parentId: number): Promise<void> {
  const rows = await notesForParent(parentType, parentId)
  const now = nowISO()
  await db.transaction('rw', db.notes, async () => {
    for (const row of rows) {
      if (row.id != null) await db.notes.update(row.id, { parentType: null, parentId: null, updatedAt: now })
    }
  })
}

/** Delete every note attached to a parent; returns them for the undo snapshot. */
export async function deleteNotesOfParent(parentType: NoteParentType, parentId: number): Promise<Note[]> {
  const rows = await notesForParent(parentType, parentId)
  await db.notes.where('[parentType+parentId]').equals([parentType, parentId]).delete()
  return rows
}

export async function snapshotNote(noteId: number): Promise<UndoSnapshot | null> {
  const note = await db.notes.get(noteId)
  if (!note) return null
  return {
    label: note.title || note.body.split('\n')[0] || '',
    items: [],
    subtasks: [],
    createdIds: [],
    notes: [note],
    noteCreatedIds: []
  }
}

export async function deleteNoteWithUndo(noteId: number): Promise<void> {
  const snapshot = await snapshotNote(noteId)
  await db.notes.delete(noteId)
  if (snapshot) pushUndo(snapshot)
}

/**
 * Brain-dump "Make note": creates a note from the item's text and deletes
 * the item. The undo snapshot restores the item and removes the new note.
 */
export async function makeNoteFromItem(item: Item): Promise<number> {
  const body = item.note ? `${item.title}\n\n${item.note}` : item.title
  const noteId = await createNote({ body })
  const snapshot: UndoSnapshot = {
    label: item.title,
    items: [{ ...item }],
    subtasks: await db.subtasks.where('itemId').equals(item.id!).toArray(),
    createdIds: [],
    notes: [],
    noteCreatedIds: [noteId]
  }
  await db.transaction('rw', db.items, db.subtasks, db.habitLogs, async () => {
    await db.habitLogs.where('habitId').equals(item.id!).delete()
    await db.subtasks.where('itemId').equals(item.id!).delete()
    await db.items.delete(item.id!)
  })
  pushUndo(snapshot)
  return noteId
}
