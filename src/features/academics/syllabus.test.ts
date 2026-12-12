import { describe, expect, it } from 'vitest'
import type { SyllabusChapter } from '../../types'
import { nextSyllabusStatus, parseBulkChapters, syllabusProgress } from './syllabus'

function chapter(status: SyllabusChapter['status']): SyllabusChapter {
  return { status } as SyllabusChapter
}

describe('syllabusProgress', () => {
  it('counts studied as not-started-exclusive and includes revised', () => {
    const result = syllabusProgress([
      chapter('not_started'),
      chapter('studied'),
      chapter('revised')
    ])
    expect(result.total).toBe(3)
    expect(result.studied).toBe(2)
    expect(result.revised).toBe(1)
    expect(result.studiedPct).toBe(67)
    expect(result.revisedPct).toBe(33)
  })

  it('returns zeros for an empty syllabus', () => {
    const result = syllabusProgress([])
    expect(result.total).toBe(0)
    expect(result.studied).toBe(0)
    expect(result.revised).toBe(0)
    expect(result.studiedPct).toBe(0)
    expect(result.revisedPct).toBe(0)
  })

  it('reports 100% when everything is revised', () => {
    const result = syllabusProgress([chapter('revised'), chapter('revised')])
    expect(result.studiedPct).toBe(100)
    expect(result.revisedPct).toBe(100)
  })
})

describe('nextSyllabusStatus', () => {
  it('cycles not_started -> studied -> revised -> not_started', () => {
    expect(nextSyllabusStatus('not_started')).toBe('studied')
    expect(nextSyllabusStatus('studied')).toBe('revised')
    expect(nextSyllabusStatus('revised')).toBe('not_started')
  })
})

describe('parseBulkChapters', () => {
  it('ignores blank lines and trims text', () => {
    expect(parseBulkChapters('\n\n Chapter A  \n\n')).toEqual([
      { heading: null, chapters: ['Chapter A'] }
    ])
  })

  it('treats "# " lines as unit headings', () => {
    expect(parseBulkChapters('# Unit 1\nAlpha\n# Unit 2\nBeta')).toEqual([
      { heading: 'Unit 1', chapters: ['Alpha'] },
      { heading: 'Unit 2', chapters: ['Beta'] }
    ])
  })

  it('groups headingless lines under one section', () => {
    expect(parseBulkChapters('Alpha\nBeta')).toEqual([
      { heading: null, chapters: ['Alpha', 'Beta'] }
    ])
  })

  it('handles mixed order with repeated "#"', () => {
    expect(parseBulkChapters('Solo\n# Only unit\nDuo')).toEqual([
      { heading: null, chapters: ['Solo'] },
      { heading: 'Only unit', chapters: ['Duo'] }
    ])
  })

  it('treats "## " as chapter text, not a heading', () => {
    expect(parseBulkChapters('## not a heading')).toEqual([
      { heading: null, chapters: ['## not a heading'] }
    ])
  })

  it('caps long lines', () => {
    const input = 'A very long chapter title that exceeds two hundred characters. '.repeat(3)
    const line = input.trim()
    expect(parseBulkChapters(input)).toEqual([
      { heading: null, chapters: [line.slice(0, 200)] }
    ])
  })

  it('deduplicates case-insensitively within a unit', () => {
    expect(parseBulkChapters('# Unit\nAlpha\nalpha\nALPHA\nBeta')).toEqual([
      { heading: 'Unit', chapters: ['Alpha', 'Beta'] }
    ])
  })

  it('normalises CRLF line endings', () => {
    expect(parseBulkChapters('# Unit\r\nAlpha\r\nBeta')).toEqual([
      { heading: 'Unit', chapters: ['Alpha', 'Beta'] }
    ])
  })

  it('returns nothing for empty input', () => {
    expect(parseBulkChapters('')).toEqual([])
    expect(parseBulkChapters('# ')).toEqual([{ heading: null, chapters: ['#'] }])
    expect(parseBulkChapters('\n\n')).toEqual([])
  })
})
