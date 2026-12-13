import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { buildDemoDataset } from './buildDemoDataset'
import { previewBackup } from '../../lib/backup'
import { addDays, isoToDateKey } from '../../lib/dates'

const NOW = new Date(2026, 11, 14, 10, 30) // Sun 14 Dec 2026, local

function allStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value)
  else if (Array.isArray(value)) value.forEach((v) => allStrings(v, out))
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => allStrings(v, out))
  return out
}

describe('demo seed dataset', () => {
  it('is deterministic for the same inputs and differs with a different seed', () => {
    const a = buildDemoDataset(NOW, 'en', 17)
    const b = buildDemoDataset(NOW, 'en', 17)
    expect(a).toEqual(b)
    const c = buildDemoDataset(NOW, 'en', 99)
    expect(c.sessions).not.toEqual(a.sessions)
    // Same titles/structure regardless of PRNG draws.
    expect(c.items.map((i) => i.title)).toEqual(a.items.map((i) => i.title))
  })

  it('produces the promised shape of the persona data', () => {
    const d = buildDemoDataset(NOW, 'en')
    expect(d.items.filter((i) => i.kind === 'project')).toHaveLength(3)
    expect(d.items.filter((i) => i.kind === 'habit')).toHaveLength(4)
    expect(d.subjects).toHaveLength(5)
    expect(d.notes).toHaveLength(6)
    expect(d.accounts).toHaveLength(2)
    expect(d.exams).toHaveLength(2)
    expect(d.guitarCourses).toHaveLength(1)
    expect(d.guitarCourses[0]?.currentItemId).toBe(d.guitarItems[1]?.id)
    const today3 = d.items.filter((i) => i.scheduledFor === isoToDateKey(NOW.toISOString()))
    expect(today3).toHaveLength(3)
    expect(today3.filter((i) => i.done)).toHaveLength(1)
    // One subject is below its attendance target, the rest are above.
    expect(d.subjects[0]!.manualAttended / d.subjects[0]!.manualTotal).toBeLessThan(0.75)
    expect(d.subjects[2]!.manualAttended / d.subjects[2]!.manualTotal).toBeGreaterThan(0.75)
    // Syllabus covers all statuses.
    expect(new Set(d.syllabusChapters.map((c) => c.status))).toEqual(
      new Set(['not_started', 'studied', 'revised'])
    )
  })

  it('keeps every date relative to now with only intended overdue items', () => {
    const d = buildDemoDataset(NOW, 'en')
    const today = isoToDateKey(NOW.toISOString())
    const eightFourDaysAgo = addDays(today, -84)
    for (const exam of d.exams) expect(exam.date > today).toBe(true)
    for (const item of d.items) {
      if (item.dueDate) expect(item.dueDate >= addDays(today, -3)).toBe(true)
    }
    const overdue = d.items.filter(
      (i) => !i.done && ((i.dueDate != null && i.dueDate < today) || (i.scheduledFor != null && i.scheduledFor < today))
    )
    expect(overdue.length).toBeGreaterThan(0)
    expect(overdue.length).toBeLessThanOrEqual(4)
    for (const s of d.sessions) {
      const date = s.startedAt.slice(0, 10)
      // Local date of the session start must sit inside the 12-week window.
      const local = isoToDateKey(s.startedAt)
      expect(local >= eightFourDaysAgo && local <= today).toBe(true)
      void date
    }
    for (const log of d.namazLogs) {
      expect(log.date >= addDays(today, -7) && log.date < today).toBe(true)
    }
    // Nothing is scheduled absurdly far in the future.
    for (const item of d.items) {
      if (item.dueDate) expect(item.dueDate <= addDays(today, 30)).toBe(true)
    }
  })

  it('contains no real-looking personal data', () => {
    const d = buildDemoDataset(NOW, 'en')
    const strings = allStrings(d)
    const emails = strings.flatMap((s) => s.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? [])
    expect(emails.length).toBeGreaterThan(0)
    for (const email of emails) expect(email.endsWith('@example.com')).toBe(true)
    // No long phone-like digit runs anywhere in the text.
    for (const s of strings) expect(/\d{10,}/.test(s)).toBe(false)
  })

  it('localizes: hinglish titles come from the hinglish demo keys', () => {
    const en = buildDemoDataset(NOW, 'en')
    const hi = buildDemoDataset(NOW, 'hinglish')
    expect(hi.subjects[0]?.name).not.toBe(en.subjects[0]?.name)
    expect(hi.subjects[0]?.name).toBe('Ganit I')
    expect(en.subjects[0]?.name).toBe('Mathematics I')
  })

  it('passes the backup importer schema checks (preview counts match)', async () => {
    const d = buildDemoDataset(NOW, 'en')
    const payload = {
      app: 'tarteeb',
      schemaVersion: 19,
      exportedAt: NOW.toISOString(),
      lastModifiedAt: NOW.toISOString(),
      data: {
        items: d.items,
        habitLogs: d.habitLogs,
        sessions: d.sessions,
        namazLogs: d.namazLogs,
        accounts: d.accounts,
        recurrences: d.recurrences,
        semesters: d.semesters,
        subjects: d.subjects,
        slots: d.slots,
        attendance: d.attendance,
        assessments: d.assessments,
        semesterResults: d.semesterResults,
        syllabusUnits: d.syllabusUnits,
        syllabusChapters: d.syllabusChapters,
        exams: d.exams,
        subtasks: d.subtasks,
        notes: d.notes,
        weeklyReviews: d.weeklyReviews,
        eveningReviews: d.eveningReviews,
        dailyNotes: d.dailyNotes,
        moneyEntries: d.moneyEntries,
        moneyCategories: d.moneyCategories,
        moneyTemplates: [],
        guitarCourses: d.guitarCourses,
        guitarGrades: [],
        guitarModules: d.guitarModules,
        guitarItems: d.guitarItems,
        practiceLogs: d.practiceLogs,
        meta: [{ key: 'weeklyFocus', value: JSON.stringify(d.weeklyFocus) }]
      }
    }
    const file = new File([JSON.stringify(payload)], 'demo-backup.json', { type: 'application/json' })
    const preview = await previewBackup(file)
    expect(preview.schemaVersion).toBe(19)
    expect(preview.items).toBe(d.items.length)
    expect(preview.sessions).toBe(d.sessions.length)
    expect(preview.subjects).toBe(d.subjects.length)
    expect(preview.accounts).toBe(d.accounts.length)
    expect(preview.notes).toBe(d.notes.length)
    expect(preview.exams).toBe(d.exams.length)
    expect(preview.namazLogs).toBe(d.namazLogs.length)
  })
})
