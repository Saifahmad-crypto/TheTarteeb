import { db } from '../db/db'
import type {
  Attendance,
  DailyNote,
  EveningReview,
  Exam,
  HabitLog,
  Item,
  MoneyEntry,
  NamazLog,
  Session,
  Slot,
  Subject,
  Subtask,
  SyllabusChapter,
  SyllabusUnit,
  TomorrowPlan
} from '../types'
import { addDays, todayKey } from '../lib/dates'
import { DEFAULT_SUBJECT_COLOR } from '../lib/subjectColors'

/**
 * Dev-only large dataset for the Phase 17a performance audit.
 *
 * Nothing in this file is reachable from a production build: `main.tsx` guards
 * the dynamic import with `import.meta.env.DEV`, which Vite replaces with
 * `false` and tree-shakes away.
 *
 * The numbers are chosen to be uncomfortable but plausible for a heavy user
 * after two years: thousands of open tasks, a year of habits, prayers, focus
 * sessions and money entries.
 */

export interface SeedCounts {
  projects: number
  openTasks: number
  doneTasks: number
  brainDump: number
  deadlines: number
  lectures: number
  habits: number
  habitLogDays: number
  prayers: number
  focusSessions: number
  moneyEntries: number
  subjects: number
  syllabusChapters: number
  exams: number
  subtasks: number
}

export const SEED_COUNTS: SeedCounts = {
  projects: 24,
  openTasks: 5_000,
  doneTasks: 2_000,
  brainDump: 500,
  deadlines: 150,
  lectures: 100,
  habits: 12,
  habitLogDays: 365,
  prayers: 365,
  focusSessions: 800,
  moneyEntries: 1_000,
  subjects: 30,
  syllabusChapters: 1_200,
  exams: 60,
  subtasks: 1_000
}

/** Small deterministic PRNG so two runs measure the same shape of data. */
function random(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0
    return state / 0x1_0000_0000
  }
}

function iso(date: Date | string, hour = 9, minute = 0): string {
  const copy = typeof date === 'string' ? new Date(`${date}T12:00:00`) : new Date(date)
  copy.setHours(hour, minute, 0, 0)
  return copy.toISOString()
}

function baseItem(overrides: Partial<Item> & Pick<Item, 'kind' | 'title'>): Omit<Item, 'id'> {
  const now = new Date().toISOString()
  return {
    note: '',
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
    repeatMissedCount: 0,
    syllabusChapterId: null,
    scheduledStart: null,
    durationMin: null,
    habitScheduleType: null,
    habitTargetPerWeek: null,
    habitWeekdays: null,
    pausedUntil: null,
    archived: false,
    ...overrides
  }
}

const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const

/** Clears planner data (settings in `meta` stay) and inserts the big dataset. */
export async function seedBigData(): Promise<SeedCounts> {
  const rnd = random(17_017)
  const todayDate = todayKey()

  await db.transaction(
    'rw',
    [
      db.items,
      db.habitLogs,
      db.sessions,
      db.namazLogs,
      db.moneyEntries,
      db.moneyCategories,
      db.semesters,
      db.subjects,
      db.slots,
      db.attendance,
      db.syllabusUnits,
      db.syllabusChapters,
      db.exams,
      db.subtasks,
      db.tomorrowPlans,
      db.dailyNotes,
      db.eveningReviews,
      db.recurrences
    ],
    async () => {
      await Promise.all([
        db.items.clear(),
        db.habitLogs.clear(),
        db.sessions.clear(),
        db.namazLogs.clear(),
        db.moneyEntries.clear(),
        db.moneyCategories.clear(),
        db.semesters.clear(),
        db.subjects.clear(),
        db.slots.clear(),
        db.attendance.clear(),
        db.syllabusUnits.clear(),
        db.syllabusChapters.clear(),
        db.exams.clear(),
        db.subtasks.clear(),
        db.tomorrowPlans.clear(),
        db.dailyNotes.clear(),
        db.eveningReviews.clear(),
        db.recurrences.clear()
      ])

      const projects = Array.from({ length: SEED_COUNTS.projects }, (_, index) =>
        baseItem({
          kind: 'project',
          title: `Project ${index + 1}`,
          createdAt: iso(addDays(todayDate, -index * 7)),
          nextStep: `Next step ${index + 1}`
        })
      )
      const projectIds = (await db.items.bulkAdd(projects as Item[], { allKeys: true })) as number[]

      const openTasks = Array.from({ length: SEED_COUNTS.openTasks }, (_, index) => {
        const scheduledFor =
          index < 3
            ? todayDate
            : index < 9
              ? addDays(todayDate, index - 2)
              : null
        return baseItem({
          kind: 'task',
          title: `Task ${index + 1}`,
          projectId: index % 3 === 0 ? projectIds[index % projectIds.length] : null,
          scheduledFor,
          createdAt: iso(addDays(todayDate, -(index % 500)), 8 + (index % 10), index % 60)
        })
      })

      const brainDump = Array.from({ length: SEED_COUNTS.brainDump }, (_, index) =>
        baseItem({
          kind: 'task',
          title: `Inbox thought ${index + 1}`,
          note: 'Captured quickly, not sorted yet.',
          createdAt: iso(addDays(todayDate, -(index % 365)), 20, index % 60)
        })
      )

      const doneTasks = Array.from({ length: SEED_COUNTS.doneTasks }, (_, index) => {
        const completed = addDays(todayDate, -(index % 365))
        return baseItem({
          kind: index % 5 === 0 ? 'deadline' : 'task',
          title: `Finished ${index + 1}`,
          done: true,
          completedAt: iso(completed, 10 + (index % 8), index % 60),
          projectId: index % 4 === 0 ? projectIds[index % projectIds.length] : null,
          createdAt: iso(addDays(completed, -3))
        })
      })

      const deadlines = Array.from({ length: SEED_COUNTS.deadlines }, (_, index) =>
        baseItem({
          kind: 'deadline',
          title: `Deadline ${index + 1}`,
          dueDate: addDays(todayDate, index - 30),
          createdAt: iso(addDays(todayDate, -index))
        })
      )

      const lectures = Array.from({ length: SEED_COUNTS.lectures }, (_, index) =>
        baseItem({
          kind: 'lecture',
          title: `Lecture ${index + 1}`,
          watched: false,
          createdAt: iso(addDays(todayDate, -index))
        })
      )

      const habitRows = Array.from({ length: SEED_COUNTS.habits }, (_, index) =>
        baseItem({
          kind: 'habit',
          title: `Habit ${index + 1}`,
          habitScheduleType: index % 3 === 0 ? 'weekly' : 'daily',
          habitTargetPerWeek: index % 3 === 0 ? 4 : null,
          createdAt: iso(addDays(todayDate, -400))
        })
      )
      const habitIds = (await db.items.bulkAdd(habitRows as Item[], { allKeys: true })) as number[]

      await db.items.bulkAdd([...openTasks, ...brainDump, ...doneTasks, ...deadlines, ...lectures] as Item[])

      const habitLogs: HabitLog[] = []
      for (const habitId of habitIds) {
        for (let day = 0; day < SEED_COUNTS.habitLogDays; day += 1) {
          if (rnd() < 0.2) continue
          habitLogs.push({
            habitId,
            date: addDays(todayDate, -day),
            note: '',
            status: rnd() < 0.94 ? 'done' : 'skipped'
          })
        }
      }
      await db.habitLogs.bulkAdd(habitLogs)

      const namazLogs: NamazLog[] = []
      for (let day = 0; day < SEED_COUNTS.prayers; day += 1) {
        for (const prayer of PRAYERS) {
          if (rnd() < 0.08) continue
          const date = addDays(todayDate, -day)
          namazLogs.push({
            id: `${date}:${prayer}`,
            date,
            prayer,
            status: rnd() < 0.9 ? 'jamaat' : rnd() < 0.6 ? 'ontime' : 'qaza',
            markedAt: iso(new Date(), 6, 0)
          })
        }
      }
      await db.namazLogs.bulkAdd(namazLogs)

      const sessions: Session[] = Array.from({ length: SEED_COUNTS.focusSessions }, (_, index) => {
        const started = addDays(todayDate, -(index % 365))
        return {
          category: index % 3 === 0 ? 'Study' : 'Deep work',
          linkedTaskId: null,
          projectId: index % 5 === 0 ? projectIds[index % projectIds.length] : null,
          startedAt: iso(started, 9 + (index % 12), index % 60),
          endedAt: iso(started, 10 + (index % 12), index % 60),
          durationMinutes: 25 + (index % 4) * 25,
          type: 'focus',
          completed: true
        }
      })
      await db.sessions.bulkAdd(sessions)

      const categoryIds = (await db.moneyCategories.bulkAdd(
        ['Food', 'Travel', 'Books', 'Subscriptions', 'Health', 'Gifts', 'Rent', 'Other'].map(
          (name, index) => ({ name, archived: false, order: index })
        ),
        { allKeys: true }
      )) as number[]

      const moneyEntries: MoneyEntry[] = Array.from(
        { length: SEED_COUNTS.moneyEntries },
        (_, index) => {
          const date = addDays(todayDate, -(index % 730))
          return {
            amountPaise: 5_000 + Math.round(rnd() * 500_000),
            type: index % 7 === 0 ? 'income' : 'expense',
            categoryId: categoryIds[index % categoryIds.length],
            date,
            note: index % 4 === 0 ? `Note ${index % 20}` : '',
            templateId: null,
            occurrenceDate: null,
            createdAt: iso(new Date(`${date}T12:00:00`)),
            updatedAt: iso(new Date(`${date}T12:00:00`))
          }
        }
      )
      await db.moneyEntries.bulkAdd(moneyEntries)

      const semesterId = (await db.semesters.add({
        label: 'Semester 7',
        isCurrent: true,
        createdAt: iso(addDays(todayDate, -120)),
        archivedAt: null
      })) as number

      const subjects: Omit<Subject, 'id'>[] = Array.from(
        { length: SEED_COUNTS.subjects },
        (_, index) => ({
          semesterId,
          name: `Subject ${index + 1}`,
          code: `CS-${400 + index}`,
          type: index % 5 === 0 ? 'lab' : 'theory',
          credits: 3 + (index % 2),
          teacher: `Teacher ${index + 1}`,
          color: DEFAULT_SUBJECT_COLOR,
          archived: false,
          createdAt: iso(addDays(todayDate, -120)),
          updatedAt: iso(addDays(todayDate, -120)),
          attendanceTarget: 75,
          manualAttended: 0,
          manualTotal: 0,
          grade: null
        })
      )
      const subjectIds = (await db.subjects.bulkAdd(subjects, { allKeys: true })) as number[]

      const slots: Omit<Slot, 'id'>[] = subjectIds.flatMap((subjectId, index) =>
        [index % 5, (index + 2) % 5].map((weekday) => ({
          semesterId,
          subjectId,
          weekday,
          startTime: '09:00',
          endTime: '10:00',
          room: `Room ${index + 1}`
        }))
      )
      const slotIds = (await db.slots.bulkAdd(slots, { allKeys: true })) as number[]

      const attendance: Omit<Attendance, 'id'>[] = []
      for (let day = 0; day < 120; day += 1) {
        const date = addDays(todayDate, -day)
        for (let index = 0; index < 3; index += 1) {
          attendance.push({
            semesterId,
            subjectId: subjectIds[(day + index) % subjectIds.length],
            slotId: slotIds[(day + index) % slotIds.length],
            date,
            status: rnd() < 0.88 ? 'present' : 'absent',
            markedAt: iso(new Date(`${date}T09:00:00`)),
            updatedAt: iso(new Date(`${date}T09:00:00`))
          })
        }
      }
      await db.attendance.bulkAdd(attendance)

      const units: Omit<SyllabusUnit, 'id'>[] = subjectIds.flatMap((subjectId) =>
        Array.from({ length: 5 }, (_, unit) => ({
          subjectId,
          semesterId,
          title: `Unit ${unit + 1}`,
          order: unit,
          createdAt: iso(addDays(todayDate, -120)),
          updatedAt: iso(addDays(todayDate, -120))
        }))
      )
      const unitIds = (await db.syllabusUnits.bulkAdd(units, { allKeys: true })) as number[]

      const chapters: Omit<SyllabusChapter, 'id'>[] = unitIds
        .slice(0, Math.ceil(SEED_COUNTS.syllabusChapters / 8))
        .flatMap((unitId, index) =>
          Array.from({ length: 8 }, (_, chapter) => ({
            unitId,
            subjectId: units[index].subjectId,
            semesterId,
            title: `Chapter ${chapter + 1}`,
            note: '',
            status: (['not_started', 'studied', 'revised'] as const)[
              Math.floor(rnd() * 3)
            ],
            order: chapter,
            createdAt: iso(addDays(todayDate, -100)),
            updatedAt: iso(addDays(todayDate, -100))
          }))
        )
      await db.syllabusChapters.bulkAdd(chapters)

      const exams: Omit<Exam, 'id'>[] = Array.from({ length: SEED_COUNTS.exams }, (_, index) => ({
        subjectId: subjectIds[index % subjectIds.length],
        semesterId,
        kind: (['mid_sem', 'end_sem', 'lab_viva'] as const)[index % 3],
        customName: null,
        date: addDays(todayDate, index - 10),
        startTime: '10:00',
        room: `Hall ${index + 1}`,
        notes: '',
        createdAt: iso(addDays(todayDate, -30)),
        updatedAt: iso(addDays(todayDate, -30))
      }))
      await db.exams.bulkAdd(exams)

      const taskIds = (await db.items.where('kind').equals('task').primaryKeys()) as number[]
      const subtasks: Omit<Subtask, 'id'>[] = Array.from(
        { length: SEED_COUNTS.subtasks },
        (_, index) => ({
          itemId: taskIds[index % taskIds.length],
          title: `Subtask ${index + 1}`,
          done: index % 2 === 0,
          order: index % 6,
          createdAt: iso(addDays(todayDate, -30)),
          updatedAt: iso(addDays(todayDate, -30))
        })
      )
      await db.subtasks.bulkAdd(subtasks)

      const dailyNotes: Omit<DailyNote, 'id'>[] = Array.from({ length: 365 }, (_, index) => ({
        date: addDays(todayDate, -index),
        note: index % 3 === 0 ? `Day ${index + 1}: steady progress.` : '',
        updatedAt: iso(addDays(todayDate, -index), 21)
      }))
      await db.dailyNotes.bulkAdd(dailyNotes)

      const eveningReviews: Omit<EveningReview, 'id'>[] = Array.from(
        { length: 365 },
        (_, index) => ({
          date: addDays(todayDate, -index),
          done: index % 2 === 0,
          updatedAt: iso(addDays(todayDate, -index), 21)
        })
      )
      await db.eveningReviews.bulkAdd(eveningReviews)

      const tomorrowPlans: Omit<TomorrowPlan, 'id'>[] = Array.from({ length: 60 }, (_, index) => ({
        date: addDays(todayDate, index),
        itemIds: taskIds.slice(index * 3, index * 3 + 3),
        createdAt: iso(addDays(todayDate, -index)),
        updatedAt: iso(addDays(todayDate, -index))
      }))
      await db.tomorrowPlans.bulkAdd(tomorrowPlans)
    }
  )

  return SEED_COUNTS
}
