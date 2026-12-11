import 'fake-indexeddb/auto'
import { afterAll, describe, expect, it } from 'vitest'
import { db } from '../../db/db'
import type { Item } from '../../types'
import { matchesQuery, runSearch, splitHighlight } from './search'

describe('search helpers', () => {
  it('matches case-insensitive substrings only when there is a query', () => {
    expect(matchesQuery('Physics Lab', 'phys')).toBe(true)
    expect(matchesQuery('Physics Lab', 'LAB')).toBe(true)
    expect(matchesQuery('Physics Lab', 'chem')).toBe(false)
    expect(matchesQuery('Physics Lab', '   ')).toBe(false)
    expect(matchesQuery(null, 'x')).toBe(false)
  })

  it('splits the first match for highlighting', () => {
    expect(splitHighlight('Physics Lab', 'lab')).toEqual({ before: 'Physics ', match: 'Lab', after: '' })
    expect(splitHighlight('Physics Lab', 'zzz')).toBeNull()
    expect(splitHighlight('Physics Lab', '')).toBeNull()
  })
})

describe('runSearch', () => {
  afterAll(async () => {
    await Promise.all([
      db.items.clear(),
      db.subjects.clear(),
      db.assessments.clear(),
      db.accounts.clear()
    ])
    db.close()
  })

  it('finds items, subjects, assessments and masked accounts across groups', async () => {
    const now = new Date().toISOString()
    const projectId = await db.items.add({
      kind: 'project',
      title: 'Physics project',
      note: '',
      projectId: null,
      dueDate: null,
      scheduledFor: null,
      done: false,
      completedAt: null,
      nextStep: 'Write the physics conclusion',
      watched: false,
      learningStatus: null,
      paused: false,
      reminderAt: null,
      reminderTime: null,
      createdAt: now,
      updatedAt: now,
      repeatId: null,
      repeatMissedCount: 0
    } as Item)
    await db.items.add({
      kind: 'task',
      title: 'Physics homework',
      note: 'Chapter 4',
      projectId: null,
      dueDate: null,
      scheduledFor: null,
      done: false,
      completedAt: null,
      nextStep: null,
      watched: false,
      learningStatus: null,
      paused: false,
      reminderAt: null,
      reminderTime: null,
      createdAt: now,
      updatedAt: now,
      repeatId: null,
      repeatMissedCount: 0
    } as Item)
    const semesterId = await db.semesters.add({
      label: 'Sem 1',
      isCurrent: true,
      createdAt: now,
      archivedAt: null
    })
    const subjectId = await db.subjects.add({
      semesterId,
      name: 'Physics',
      code: 'PHY101',
      type: 'theory',
      credits: 4,
      teacher: null,
      color: '#000',
      archived: false,
      createdAt: now,
      updatedAt: now,
      attendanceTarget: null,
      manualAttended: 0,
      manualTotal: 0,
      grade: null
    })
    await db.assessments.add({
      semesterId,
      subjectId,
      name: 'Physics midterm',
      obtained: 0,
      max: 100,
      weightage: 30,
      createdAt: now,
      updatedAt: now
    })
    await db.accounts.add({
      id: 1,
      tool: 'ChatGPT',
      label: 'Physics helper',
      identifier: 'student@example.com',
      plan: 'free',
      status: 'available',
      resetAt: null,
      lastUsedAt: null,
      notes: 'Best for physics doubts',
      hideEmail: false,
      createdAt: now,
      updatedAt: now
    })

    const groups = await runSearch('phys')
    const byGroup = Object.fromEntries(groups.map((entry) => [entry.group, entry.results]))
    expect(byGroup.tasks?.[0]?.title).toBe('Physics homework')
    expect(byGroup.projects?.[0]?.title).toBe('Physics project')
    expect(byGroup.projects?.[0]?.secondary).toContain('conclusion')
    expect(byGroup.subjects?.[0]?.title).toBe('Physics')
    expect(byGroup.assessments?.[0]?.title).toBe('Physics midterm')
    expect(byGroup.accounts?.[0]?.title).toBe('Physics helper')
    expect(byGroup.accounts?.[0]?.secondary).toContain('s***@example.com')
    expect(byGroup.accounts?.[0]?.secondary).not.toContain('student@example.com')
    expect(projectId).toBeGreaterThan(0)

    expect(await runSearch('student@example.com')).toEqual([])
  })
})
