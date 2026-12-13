import type { Note, NoteParentType } from '../types'

export const NOTE_BODY_MAX = 20_000

export type NoteFilter = 'all' | 'pinned' | 'project' | 'subject' | 'none'

export function noteTitle(note: Pick<Note, 'title' | 'body'>): string {
  const title = note.title.trim()
  if (title) return title
  const firstLine = note.body.split('\n').map((l) => l.trim()).find((l) => l.length > 0) ?? ''
  return firstLine
}

/** Two-line excerpt: first non-empty lines joined, collapsed whitespace. */
export function noteExcerpt(note: Pick<Note, 'title' | 'body'>, maxChars = 140): string {
  const lines = note.body.split('\n').map((l) => l.trim()).filter((l) => l.length > 0)
  const text = lines.join(' ').replace(/\s+/g, ' ')
  if (text.length <= maxChars) return text
  return `${text.slice(0, maxChars - 1).trimEnd()}…`
}

/** Pinned first, then most recently updated. */
export function sortNotes(notes: readonly Note[]): Note[] {
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    return b.updatedAt.localeCompare(a.updatedAt)
  })
}

export function filterNotes(notes: readonly Note[], filter: NoteFilter): Note[] {
  switch (filter) {
    case 'pinned':
      return notes.filter((n) => n.pinned)
    case 'project':
      return notes.filter((n) => n.parentType === 'project')
    case 'subject':
      return notes.filter((n) => n.parentType === 'subject')
    case 'none':
      return notes.filter((n) => n.parentType === null)
    default:
      return [...notes]
  }
}

export function attachNote(
  note: Note,
  parentType: NoteParentType | null,
  parentId: number | null,
  nowIso: string
): Note {
  return {
    ...note,
    parentType: parentId == null ? null : parentType,
    parentId,
    updatedAt: nowIso
  }
}

export function detachNote(note: Note, nowIso: string): Note {
  return { ...note, parentType: null, parentId: null, updatedAt: nowIso }
}

/** Highlight ranges (start/end offsets) for a case-insensitive query. */
export function highlightRanges(text: string, query: string): Array<[number, number]> {
  const needle = query.trim().toLowerCase()
  if (!needle) return []
  const haystack = text.toLowerCase()
  const ranges: Array<[number, number]> = []
  let from = 0
  for (;;) {
    const at = haystack.indexOf(needle, from)
    if (at < 0) break
    ranges.push([at, at + needle.length])
    from = at + needle.length
  }
  return ranges
}

/** Excerpt around the first match of `query`, for search results. */
export function searchExcerpt(body: string, query: string, radius = 60): string {
  const needle = query.trim().toLowerCase()
  const at = needle ? body.toLowerCase().indexOf(needle) : -1
  if (at < 0) return noteExcerpt({ title: '', body }, radius * 2)
  const start = Math.max(0, at - radius)
  const end = Math.min(body.length, at + needle.length + radius)
  const slice = body.slice(start, end).replace(/\s+/g, ' ').trim()
  return `${start > 0 ? '…' : ''}${slice}${end < body.length ? '…' : ''}`
}

/**
 * Conflict detection for the two-tab editor: the stored note changed after
 * the version this tab loaded (`baseUpdatedAt`), and local edits diverge.
 */
export function hasExternalConflict(
  stored: Pick<Note, 'updatedAt' | 'title' | 'body'>,
  baseUpdatedAt: string,
  local: Pick<Note, 'title' | 'body'>
): boolean {
  if (stored.updatedAt <= baseUpdatedAt) return false
  return stored.title !== local.title || stored.body !== local.body
}

export interface DebouncedSaver {
  schedule: (fn: () => void) => void
  flush: () => void
  cancel: () => void
}

/** Tiny debounce with an explicit flush, timer functions injectable for tests. */
export function createDebouncedSaver(
  waitMs: number,
  timers: { setTimeout: (fn: () => void, ms: number) => unknown; clearTimeout: (h: unknown) => void } = {
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimeout: (h) => globalThis.clearTimeout(h as ReturnType<typeof setTimeout>)
  }
): DebouncedSaver {
  let handle: unknown = null
  let pending: (() => void) | null = null
  return {
    schedule(fn) {
      pending = fn
      if (handle !== null) timers.clearTimeout(handle)
      handle = timers.setTimeout(() => {
        handle = null
        const run = pending
        pending = null
        run?.()
      }, waitMs)
    },
    flush() {
      if (handle !== null) {
        timers.clearTimeout(handle)
        handle = null
      }
      const run = pending
      pending = null
      run?.()
    },
    cancel() {
      if (handle !== null) timers.clearTimeout(handle)
      handle = null
      pending = null
    }
  }
}
