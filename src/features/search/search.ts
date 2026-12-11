import { db } from '../../db/db'
import type { Page } from '../../types'
import { maskIdentifier } from '../accounts/accounts'

export type SearchGroup =
  | 'tasks'
  | 'deadlines'
  | 'projects'
  | 'learning'
  | 'done'
  | 'subjects'
  | 'assessments'
  | 'accounts'

export const SEARCH_GROUP_ORDER: SearchGroup[] = [
  'tasks',
  'deadlines',
  'projects',
  'learning',
  'done',
  'subjects',
  'assessments',
  'accounts'
]

export interface SearchResult {
  key: string
  group: SearchGroup
  title: string
  secondary: string
  page: Page
  /** Open the existing item editor on Later. */
  editId?: number
  /** Academics category to open, if any. */
  category?: string
}

export interface SearchGroupResult {
  group: SearchGroup
  results: SearchResult[]
}

/** Case-insensitive substring test; an empty query never matches. */
export function matchesQuery(value: string | null | undefined, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return false
  return (value ?? '').toLowerCase().includes(needle)
}

/** Splits text into [before, match, after] for highlighting. */
export function splitHighlight(value: string, query: string): { before: string; match: string; after: string } | null {
  const needle = query.trim()
  if (!needle) return null
  const index = value.toLowerCase().indexOf(needle.toLowerCase())
  if (index < 0) return null
  return {
    before: value.slice(0, index),
    match: value.slice(index, index + needle.length),
    after: value.slice(index + needle.length)
  }
}

/**
 * Runs a fully offline search across every searchable store. Accounts are
 * searched by tool, label and notes only — the email/identifier is never a
 * search field and is always masked in the returned secondary line.
 */
export async function runSearch(query: string): Promise<SearchGroupResult[]> {
  const needle = query.trim()
  if (!needle) return []

  const [items, subjects, assessments, accounts] = await Promise.all([
    db.items.toArray(),
    db.subjects.toArray(),
    db.assessments.toArray(),
    db.accounts.toArray()
  ])

  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]))
  const groups: Record<SearchGroup, SearchResult[]> = {
    tasks: [],
    deadlines: [],
    projects: [],
    learning: [],
    done: [],
    subjects: [],
    assessments: [],
    accounts: []
  }

  for (const item of items) {
    if (!matchesQuery(item.title, needle) && !matchesQuery(item.nextStep, needle)) continue
    if (item.done) {
      if (!matchesQuery(item.title, needle)) continue
      groups.done.push({
        key: `done-${item.id}`,
        group: 'done',
        title: item.title,
        secondary: item.completedAt ? item.completedAt.slice(0, 10) : '',
        page: 'done'
      })
      continue
    }
    if (item.kind === 'task') {
      groups.tasks.push({
        key: `task-${item.id}`,
        group: 'tasks',
        title: item.title,
        secondary: item.note,
        page: 'later',
        editId: item.id
      })
    } else if (item.kind === 'deadline') {
      groups.deadlines.push({
        key: `deadline-${item.id}`,
        group: 'deadlines',
        title: item.title,
        secondary: item.dueDate ?? item.note,
        page: 'later',
        editId: item.id
      })
    } else if (item.kind === 'project') {
      groups.projects.push({
        key: `project-${item.id}`,
        group: 'projects',
        title: item.title,
        secondary: item.nextStep ?? item.note,
        page: 'projects'
      })
    } else if (item.kind === 'learning') {
      groups.learning.push({
        key: `learning-${item.id}`,
        group: 'learning',
        title: item.title,
        secondary: item.note || item.learningStatus || '',
        page: 'learning'
      })
    }
  }

  for (const subject of subjects) {
    if (!matchesQuery(subject.name, needle) && !matchesQuery(subject.code, needle)) continue
    groups.subjects.push({
      key: `subject-${subject.id}`,
      group: 'subjects',
      title: subject.name,
      secondary: subject.code,
      page: 'academics'
    })
  }

  for (const assessment of assessments) {
    if (!matchesQuery(assessment.name, needle)) continue
    groups.assessments.push({
      key: `assessment-${assessment.id}`,
      group: 'assessments',
      title: assessment.name,
      secondary: subjectById.get(assessment.subjectId)?.name ?? '',
      page: 'academics'
    })
  }

  for (const account of accounts) {
    if (
      !matchesQuery(account.tool, needle) &&
      !matchesQuery(account.label, needle) &&
      !matchesQuery(account.notes, needle)
    ) {
      continue
    }
    groups.accounts.push({
      key: `account-${account.id}`,
      group: 'accounts',
      title: account.label || account.tool,
      secondary: [account.tool, maskIdentifier(account.identifier)].filter(Boolean).join(' · '),
      page: 'accounts'
    })
  }

  return SEARCH_GROUP_ORDER.map((group) => ({
    group,
    results: groups[group].slice(0, 50)
  })).filter((entry) => entry.results.length > 0)
}
