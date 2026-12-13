import { describe, expect, it, vi } from 'vitest'
import {
  attachNote,
  createDebouncedSaver,
  detachNote,
  filterNotes,
  hasExternalConflict,
  highlightRanges,
  noteExcerpt,
  noteTitle,
  searchExcerpt,
  sortNotes,
  type NoteFilter
} from './notes'
import type { Note } from '../types'

function note(overrides: Partial<Note> = {}): Note {
  return {
    id: 1,
    title: '',
    body: '',
    parentType: null,
    parentId: null,
    pinned: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  }
}

describe('note title and excerpt', () => {
  it('uses the title when present, else the first non-empty line', () => {
    expect(noteTitle(note({ title: '  My title ', body: 'Body' }))).toBe('My title')
    expect(noteTitle(note({ body: '\n\n  First line\nSecond' }))).toBe('First line')
    expect(noteTitle(note({ body: '   ' }))).toBe('')
  })

  it('builds a two-line excerpt with collapsed whitespace', () => {
    const text = noteExcerpt(note({ body: 'Line one\n  line   two\nLine three' }))
    expect(text).toBe('Line one line two Line three')
    const long = noteExcerpt(note({ body: 'x'.repeat(300) }), 50)
    expect(long.length).toBeLessThanOrEqual(50)
    expect(long.endsWith('…')).toBe(true)
  })
})

describe('sorting and filtering', () => {
  const notes = [
    note({ id: 1, updatedAt: '2026-01-03T00:00:00.000Z' }),
    note({ id: 2, pinned: true, updatedAt: '2026-01-01T00:00:00.000Z' }),
    note({ id: 3, parentType: 'project', parentId: 9, updatedAt: '2026-01-04T00:00:00.000Z' }),
    note({ id: 4, parentType: 'subject', parentId: 2, updatedAt: '2026-01-02T00:00:00.000Z' }),
    note({ id: 5, parentType: 'item', parentId: 7, updatedAt: '2026-01-05T00:00:00.000Z' })
  ]

  it('sorts pinned first, then newest updated', () => {
    expect(sortNotes(notes).map((n) => n.id)).toEqual([2, 5, 3, 1, 4])
  })

  it('filters all/pinned/project/subject/none', () => {
    const ids = (f: NoteFilter) => filterNotes(notes, f).map((n) => n.id)
    expect(ids('all')).toEqual([1, 2, 3, 4, 5])
    expect(ids('pinned')).toEqual([2])
    expect(ids('project')).toEqual([3])
    expect(ids('subject')).toEqual([4])
    expect(ids('none')).toEqual([1, 2])
  })
})

describe('attach and detach', () => {
  it('attaches and detaches without losing content', () => {
    const attached = attachNote(note({ body: 'hello' }), 'chapter', 42, '2026-02-01T00:00:00.000Z')
    expect(attached.parentType).toBe('chapter')
    expect(attached.parentId).toBe(42)
    expect(attached.updatedAt).toBe('2026-02-01T00:00:00.000Z')
    const detached = detachNote(attached, '2026-02-02T00:00:00.000Z')
    expect(detached.parentType).toBeNull()
    expect(detached.parentId).toBeNull()
    expect(detached.body).toBe('hello')
    // A null parentId always means unattached, whatever type was passed.
    expect(attachNote(note(), 'project', null, '2026-02-01T00:00:00.000Z').parentType).toBeNull()
  })
})

describe('search highlight and excerpt', () => {
  it('finds all case-insensitive ranges', () => {
    expect(highlightRanges('Atom atom ATOM', 'atom')).toEqual([[0, 4], [5, 9], [10, 14]])
    expect(highlightRanges('nothing here', 'xyz')).toEqual([])
    expect(highlightRanges('abc', '  ')).toEqual([])
  })

  it('centers the excerpt on the first match', () => {
    const body = `${'a'.repeat(100)}needle${'b'.repeat(100)}`
    const excerpt = searchExcerpt(body, 'NEEDLE', 10)
    expect(excerpt).toContain('needle')
    expect(excerpt.startsWith('…')).toBe(true)
    expect(excerpt.endsWith('…')).toBe(true)
  })
})

describe('external-change conflict detection', () => {
  const base = '2026-01-01T00:00:00.000Z'
  it('flags a diverged newer stored version only', () => {
    expect(
      hasExternalConflict({ updatedAt: base, title: 'A', body: 'x' }, base, { title: 'B', body: 'x' })
    ).toBe(false)
    expect(
      hasExternalConflict(
        { updatedAt: '2026-01-02T00:00:00.000Z', title: 'Theirs', body: 'x' },
        base,
        { title: 'Mine', body: 'x' }
      )
    ).toBe(true)
    // Stored changed but local matches it exactly: no conflict.
    expect(
      hasExternalConflict(
        { updatedAt: '2026-01-02T00:00:00.000Z', title: 'Same', body: 'x' },
        base,
        { title: 'Same', body: 'x' }
      )
    ).toBe(false)
  })
})

describe('debounced saver', () => {
  it('coalesces rapid schedules and flushes on demand', () => {
    vi.useFakeTimers()
    try {
      const saver = createDebouncedSaver(500)
      const fn = vi.fn()
      saver.schedule(fn)
      saver.schedule(fn)
      saver.schedule(fn)
      expect(fn).not.toHaveBeenCalled()
      vi.advanceTimersByTime(500)
      expect(fn).toHaveBeenCalledTimes(1)

      saver.schedule(fn)
      saver.flush()
      expect(fn).toHaveBeenCalledTimes(2)
      vi.advanceTimersByTime(1000)
      expect(fn).toHaveBeenCalledTimes(2)

      saver.schedule(fn)
      saver.cancel()
      vi.advanceTimersByTime(1000)
      expect(fn).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })
})
