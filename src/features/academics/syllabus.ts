import type { SyllabusChapter, SyllabusStatus } from '../../types'

export interface SyllabusProgress {
  total: number
  studied: number
  revised: number
  studiedPct: number
  revisedPct: number
}

/** Studied % includes revised chapters, as requested. */
export function syllabusProgress(chapters: Pick<SyllabusChapter, 'status'>[]): SyllabusProgress {
  const total = chapters.length
  const revised = chapters.filter((chapter) => chapter.status === 'revised').length
  const studied = chapters.filter((chapter) => chapter.status !== 'not_started').length
  return {
    total,
    studied,
    revised,
    studiedPct: total === 0 ? 0 : Math.round((studied / total) * 100),
    revisedPct: total === 0 ? 0 : Math.round((revised / total) * 100)
  }
}

export function nextSyllabusStatus(status: SyllabusStatus): SyllabusStatus {
  if (status === 'not_started') return 'studied'
  if (status === 'studied') return 'revised'
  return 'not_started'
}

export interface BulkSection {
  heading: string | null
  chapters: string[]
}

const MAX_CHAPTER_LENGTH = 200

/**
 * Parses pasted syllabus lines. `# ` starts a unit; blank lines are ignored.
 * Chapter titles are trimmed, capped and deduplicated case-insensitively
 * within their own unit.
 */
export function parseBulkChapters(text: string): BulkSection[] {
  const sections: BulkSection[] = []
  let current: BulkSection | null = null
  const seen = new Map<BulkSection, Set<string>>()

  const startSection = (heading: string | null): BulkSection => {
    const section: BulkSection = { heading, chapters: [] }
    sections.push(section)
    seen.set(section, new Set())
    return section
  }

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith('# ')) {
      const heading = line.slice(2).trim().slice(0, MAX_CHAPTER_LENGTH)
      current = heading ? startSection(heading) : startSection(null)
      continue
    }
    if (!current) current = startSection(null)
    const title = line.slice(0, MAX_CHAPTER_LENGTH)
    const key = title.toLowerCase()
    const bucket = seen.get(current)!
    if (bucket.has(key)) continue
    bucket.add(key)
    current.chapters.push(title)
  }

  return sections.filter((section) => section.chapters.length > 0)
}
