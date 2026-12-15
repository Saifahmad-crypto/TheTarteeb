import Dexie, { type Table } from 'dexie'
import { databaseName } from '../lib/demo'
import type { Account, Attendance, Assessment, DailyNote, EveningReview, Exam, GuitarCourse, GuitarGrade, GuitarItem, GuitarModule, HabitLog, Item, Meta, MoneyCategory, MoneyEntry, MoneyTemplate, NamazLog, Note, PracticeLog, RamadanDay, RamadanNight, RamadanSeason, Recurrence, Semester, SemesterResult, Session, Slot, Subject, Subtask, SyllabusChapter, SyllabusUnit, TomorrowPlan, VaultItem, VaultMeta, WeeklyReview } from '../types'

class TarteebDB extends Dexie {
  items!: Table<Item, number>
  habitLogs!: Table<HabitLog, number>
  meta!: Table<Meta, string>
  sessions!: Table<Session, number>
  namazLogs!: Table<NamazLog, string>
  accounts!: Table<Account, number>
  recurrences!: Table<Recurrence, number>
  semesters!: Table<Semester, number>
  subjects!: Table<Subject, number>
  slots!: Table<Slot, number>
  attendance!: Table<Attendance, number>
  assessments!: Table<Assessment, number>
  semesterResults!: Table<SemesterResult, number>
  syllabusUnits!: Table<SyllabusUnit, number>
  syllabusChapters!: Table<SyllabusChapter, number>
  exams!: Table<Exam, number>
  subtasks!: Table<Subtask, number>
  tomorrowPlans!: Table<TomorrowPlan, number>
  dailyNotes!: Table<DailyNote, number>
  eveningReviews!: Table<EveningReview, number>
  moneyEntries!: Table<MoneyEntry, number>
  moneyCategories!: Table<MoneyCategory, number>
  moneyTemplates!: Table<MoneyTemplate, number>
  ramadanSeasons!: Table<RamadanSeason, string>
  ramadanDays!: Table<RamadanDay, string>
  ramadanNights!: Table<RamadanNight, string>
  notes!: Table<Note, number>
  weeklyReviews!: Table<WeeklyReview, string>
  guitarCourses!: Table<GuitarCourse, number>
  guitarGrades!: Table<GuitarGrade, number>
  guitarModules!: Table<GuitarModule, number>
  guitarItems!: Table<GuitarItem, number>
  practiceLogs!: Table<PracticeLog, number>
  vaultItems!: Table<VaultItem, number>
  vaultMeta!: Table<VaultMeta, number>

  constructor(name: string) {
    super(name)
    this.version(1).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key'
    })

    // Phase 2: add the sessions table. Existing items, logs and meta are
    // untouched; the upgrade only fills in the new `paused` flag.
    this.version(2)
      .stores({
        items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt',
        habitLogs: '++id, habitId, date, [habitId+date]',
        meta: 'key',
        sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed'
      })
      .upgrade(async (tx) => {
        await tx
          .table<Item>('items')
          .toCollection()
          .modify((item) => {
            if (typeof item.paused !== 'boolean') item.paused = false
          })
      })

    // Phase 3: namaz marks + AI tool accounts. Existing tables keep their
    // rows; only the new reminder fields are filled in.
    this.version(3)
      .stores({
        items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt',
        habitLogs: '++id, habitId, date, [habitId+date]',
        meta: 'key',
        sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
        namazLogs: 'id, date, prayer, status',
        accounts: '++id, tool, status, resetAt, updatedAt'
      })
      .upgrade(async (tx) => {
        await tx
          .table<Item>('items')
          .toCollection()
          .modify((item) => {
            if (typeof item.reminderAt !== 'string') item.reminderAt = null
            if (typeof item.reminderTime !== 'string') item.reminderTime = null
          })
      })

    // Phase 6: academics + recurring tasks. Existing tables keep all rows;
    // items get two new nullable fields, everything else is brand new.
    this.version(4)
      .stores({
        items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId',
        habitLogs: '++id, habitId, date, [habitId+date]',
        meta: 'key',
        sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
        namazLogs: 'id, date, prayer, status',
        accounts: '++id, tool, status, resetAt, updatedAt',
        recurrences: '++id, active, type',
        semesters: '++id, isCurrent, createdAt',
        subjects: '++id, semesterId, archived, [semesterId+archived]',
        slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
        attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
        assessments: '++id, semesterId, subjectId',
        semesterResults: '++id, semesterId, isManual'
      })
      .upgrade(async (tx) => {
        await tx
          .table<Item>('items')
          .toCollection()
          .modify((item) => {
            if (typeof item.repeatId !== 'number') item.repeatId = null
            if (typeof item.repeatMissedCount !== 'number') item.repeatMissedCount = 0
          })
      })

    // Phase 6 schema-only fix: the compound indexes used by Timetable and the
    // recurrence lookup must exist. No rows change; data is preserved.
    this.version(5).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key',
      sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
      namazLogs: 'id, date, prayer, status',
      accounts: '++id, tool, status, resetAt, updatedAt',
      recurrences: '++id, active, type',
      semesters: '++id, isCurrent, createdAt',
      subjects: '++id, semesterId, archived, [semesterId+archived]',
      slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
      attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
      assessments: '++id, semesterId, subjectId',
      semesterResults: '++id, semesterId, isManual'
    })

    // Phase 10a: syllabus, exams and subtasks. Existing tables keep every row;
    // items gain one nullable chapter link and the new tables start empty.
    this.version(6)
      .stores({
        items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId',
        habitLogs: '++id, habitId, date, [habitId+date]',
        meta: 'key',
        sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
        namazLogs: 'id, date, prayer, status',
        accounts: '++id, tool, status, resetAt, updatedAt',
        recurrences: '++id, active, type',
        semesters: '++id, isCurrent, createdAt',
        subjects: '++id, semesterId, archived, [semesterId+archived]',
        slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
        attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
        assessments: '++id, semesterId, subjectId',
        semesterResults: '++id, semesterId, isManual',
        syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
        syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
        exams: '++id, subjectId, semesterId, date, [semesterId+date]',
        subtasks: '++id, itemId, done, [itemId+order]'
      })
      .upgrade(async (tx) => {
        await tx
          .table('items')
          .toCollection()
          .modify((item) => {
            if (!('syllabusChapterId' in item)) (item as Item).syllabusChapterId = null
          })
      })

    // Phase 10b: auto-suggest Today's 3 + evening review. Existing tables keep
    // every row; the three new tables start empty and are indexed by date.
    this.version(7)
      .stores({
        items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId',
        habitLogs: '++id, habitId, date, [habitId+date]',
        meta: 'key',
        sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
        namazLogs: 'id, date, prayer, status',
        accounts: '++id, tool, status, resetAt, updatedAt',
        recurrences: '++id, active, type',
        semesters: '++id, isCurrent, createdAt',
        subjects: '++id, semesterId, archived, [semesterId+archived]',
        slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
        attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
        assessments: '++id, semesterId, subjectId',
        semesterResults: '++id, semesterId, isManual',
        syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
        syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
        exams: '++id, subjectId, semesterId, date, [semesterId+date]',
        subtasks: '++id, itemId, done, [itemId+order]',
        tomorrowPlans: '++id, date, [date]',
        dailyNotes: '++id, date, [date]',
        eveningReviews: '++id, date, [date]'
      })

    // Phase 10c: voice input + consistency heatmap + weekly share card.
    // All new preferences live in the settings JSON stored in `meta`, so no
    // new tables are needed. The version bump marks the settings-shape change;
    // normalizeSettings() fills defaults for old backups.
    this.version(8).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key',
      sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
      namazLogs: 'id, date, prayer, status',
      accounts: '++id, tool, status, resetAt, updatedAt',
      recurrences: '++id, active, type',
      semesters: '++id, isCurrent, createdAt',
      subjects: '++id, semesterId, archived, [semesterId+archived]',
      slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
      attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
      assessments: '++id, semesterId, subjectId',
      semesterResults: '++id, semesterId, isManual',
      syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
      syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
      exams: '++id, subjectId, semesterId, date, [semesterId+date]',
      subtasks: '++id, itemId, done, [itemId+order]',
      tomorrowPlans: '++id, date, [date]',
      dailyNotes: '++id, date, [date]',
      eveningReviews: '++id, date, [date]'
    })

    // Phase 11: Refresh corner. All preferences live in the settings JSON, so
    // this is a settings-shape bump with the same tables.
    this.version(9).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key',
      sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
      namazLogs: 'id, date, prayer, status',
      accounts: '++id, tool, status, resetAt, updatedAt',
      recurrences: '++id, active, type',
      semesters: '++id, isCurrent, createdAt',
      subjects: '++id, semesterId, archived, [semesterId+archived]',
      slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
      attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
      assessments: '++id, semesterId, subjectId',
      semesterResults: '++id, semesterId, isManual',
      syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
      syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
      exams: '++id, subjectId, semesterId, date, [semesterId+date]',
      subtasks: '++id, itemId, done, [itemId+order]',
      tomorrowPlans: '++id, date, [date]',
      dailyNotes: '++id, date, [date]',
      eveningReviews: '++id, date, [date]'
    })

    // Phase 12: smart quick add, swipe/undo, shortcuts, What's new. Preferences
    // live in the settings JSON, so this is a settings-shape bump.
    this.version(10).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key',
      sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
      namazLogs: 'id, date, prayer, status',
      accounts: '++id, tool, status, resetAt, updatedAt',
      recurrences: '++id, active, type',
      semesters: '++id, isCurrent, createdAt',
      subjects: '++id, semesterId, archived, [semesterId+archived]',
      slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
      attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
      assessments: '++id, semesterId, subjectId',
      semesterResults: '++id, semesterId, isManual',
      syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
      syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
      exams: '++id, subjectId, semesterId, date, [semesterId+date]',
      subtasks: '++id, itemId, done, [itemId+order]',
      tomorrowPlans: '++id, date, [date]',
      dailyNotes: '++id, date, [date]',
      eveningReviews: '++id, date, [date]'
    })

    // Phase 13: today timeline + month calendar. Items gain two optional time
    // block fields; existing rows are backfilled to null.
    this.version(11)
      .stores({
        items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId',
        habitLogs: '++id, habitId, date, [habitId+date]',
        meta: 'key',
        sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
        namazLogs: 'id, date, prayer, status',
        accounts: '++id, tool, status, resetAt, updatedAt',
        recurrences: '++id, active, type',
        semesters: '++id, isCurrent, createdAt',
        subjects: '++id, semesterId, archived, [semesterId+archived]',
        slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
        attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
        assessments: '++id, semesterId, subjectId',
        semesterResults: '++id, semesterId, isManual',
        syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
        syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
        exams: '++id, subjectId, semesterId, date, [semesterId+date]',
        subtasks: '++id, itemId, done, [itemId+order]',
        tomorrowPlans: '++id, date, [date]',
        dailyNotes: '++id, date, [date]',
        eveningReviews: '++id, date, [date]'
      })
      .upgrade(async (tx) => {
        await tx
          .table<Item>('items')
          .toCollection()
          .modify((item) => {
            const row = item as unknown as Record<string, unknown>
            if (!('scheduledStart' in row)) row.scheduledStart = null
            if (!('durationMin' in row)) row.durationMin = null
          })
      })

    // Phase 14: habit upgrade + money tracker. Existing habits keep their
    // logs and streaks; new money tables start empty (seeded in the UI).
    this.version(12)
      .stores({
        items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId',
        habitLogs: '++id, habitId, date, [habitId+date]',
        meta: 'key',
        sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
        namazLogs: 'id, date, prayer, status',
        accounts: '++id, tool, status, resetAt, updatedAt',
        recurrences: '++id, active, type',
        semesters: '++id, isCurrent, createdAt',
        subjects: '++id, semesterId, archived, [semesterId+archived]',
        slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
        attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
        assessments: '++id, semesterId, subjectId',
        semesterResults: '++id, semesterId, isManual',
        syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
        syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
        exams: '++id, subjectId, semesterId, date, [semesterId+date]',
        subtasks: '++id, itemId, done, [itemId+order]',
        tomorrowPlans: '++id, date, [date]',
        dailyNotes: '++id, date, [date]',
        eveningReviews: '++id, date, [date]',
        moneyEntries: '++id, date, categoryId, templateId, [templateId+occurrenceDate]',
        moneyCategories: '++id, archived, order',
        moneyTemplates: '++id, paused, cadence'
      })
      .upgrade(async (tx) => {
        await tx
          .table<Item>('items')
          .toCollection()
          .modify((item) => {
            const row = item as unknown as Record<string, unknown>
            if (!('habitScheduleType' in row)) row.habitScheduleType = null
            if (!('habitTargetPerWeek' in row)) row.habitTargetPerWeek = null
            if (!('habitWeekdays' in row)) row.habitWeekdays = null
            if (!('pausedUntil' in row)) row.pausedUntil = null
            if (!('archived' in row)) row.archived = false
          })
        await tx
          .table<HabitLog>('habitLogs')
          .toCollection()
          .modify((log) => {
            const row = log as unknown as Record<string, unknown>
            if (typeof row.status !== 'string') row.status = 'done'
            if (typeof row.note !== 'string') row.note = ''
          })
      })

    // Phase 15: Ramadan mode. New tables start empty; no existing row changes.
    // Preferences live in the settings JSON, so this is a table-only bump.
    this.version(13).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key',
      sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
      namazLogs: 'id, date, prayer, status',
      accounts: '++id, tool, status, resetAt, updatedAt',
      recurrences: '++id, active, type',
      semesters: '++id, isCurrent, createdAt',
      subjects: '++id, semesterId, archived, [semesterId+archived]',
      slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
      attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
      assessments: '++id, semesterId, subjectId',
      semesterResults: '++id, semesterId, isManual',
      syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
      syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
      exams: '++id, subjectId, semesterId, date, [semesterId+date]',
      subtasks: '++id, itemId, done, [itemId+order]',
      tomorrowPlans: '++id, date, [date]',
      dailyNotes: '++id, date, [date]',
      eveningReviews: '++id, date, [date]',
      moneyEntries: '++id, date, categoryId, templateId, [templateId+occurrenceDate]',
      moneyCategories: '++id, archived, order',
      moneyTemplates: '++id, paused, cadence',
      ramadanSeasons: 'id, start, estimatedStart',
      ramadanDays: 'date, season, day',
      ramadanNights: 'id, season, night'
    })
    // Phase 17a: index completedAt so the Done log can read finished items
    // without scanning every task. No row changes.
    this.version(14).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId, completedAt',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key',
      sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
      namazLogs: 'id, date, prayer, status',
      accounts: '++id, tool, status, resetAt, updatedAt',
      recurrences: '++id, active, type',
      semesters: '++id, isCurrent, createdAt',
      subjects: '++id, semesterId, archived, [semesterId+archived]',
      slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
      attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
      assessments: '++id, semesterId, subjectId',
      semesterResults: '++id, semesterId, isManual',
      syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
      syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
      exams: '++id, subjectId, semesterId, date, [semesterId+date]',
      subtasks: '++id, itemId, done, [itemId+order]',
      tomorrowPlans: '++id, date, [date]',
      dailyNotes: '++id, date, [date]',
      eveningReviews: '++id, date, [date]',
      moneyEntries: '++id, date, categoryId, templateId, [templateId+occurrenceDate]',
      moneyCategories: '++id, archived, order',
      moneyTemplates: '++id, paused, cadence',
      ramadanSeasons: 'id, start, estimatedStart',
      ramadanDays: 'date, season, day',
      ramadanNights: 'id, season, night'
    })
    // Phase 17c: notes + weekly reviews. New tables start empty; no existing
    // row changes, so the upgrade is stores-only.
    this.version(15).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId, completedAt',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key',
      sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
      namazLogs: 'id, date, prayer, status',
      accounts: '++id, tool, status, resetAt, updatedAt',
      recurrences: '++id, active, type',
      semesters: '++id, isCurrent, createdAt',
      subjects: '++id, semesterId, archived, [semesterId+archived]',
      slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
      attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
      assessments: '++id, semesterId, subjectId',
      semesterResults: '++id, semesterId, isManual',
      syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
      syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
      exams: '++id, subjectId, semesterId, date, [semesterId+date]',
      subtasks: '++id, itemId, done, [itemId+order]',
      tomorrowPlans: '++id, date, [date]',
      dailyNotes: '++id, date, [date]',
      eveningReviews: '++id, date, [date]',
      moneyEntries: '++id, date, categoryId, templateId, [templateId+occurrenceDate]',
      moneyCategories: '++id, archived, order',
      moneyTemplates: '++id, paused, cadence',
      ramadanSeasons: 'id, start, estimatedStart',
      ramadanDays: 'date, season, day',
      ramadanNights: 'id, season, night',
      notes: '++id, updatedAt, pinned, parentType, parentId, [parentType+parentId], createdAt',
      weeklyReviews: 'weekStart, completedAt'
    })
    // Phase 17d: guitar course tracker. New tables start empty; no existing
    // row changes, so the upgrade is stores-only.
    this.version(16).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId, completedAt',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key',
      sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
      namazLogs: 'id, date, prayer, status',
      accounts: '++id, tool, status, resetAt, updatedAt',
      recurrences: '++id, active, type',
      semesters: '++id, isCurrent, createdAt',
      subjects: '++id, semesterId, archived, [semesterId+archived]',
      slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
      attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
      assessments: '++id, semesterId, subjectId',
      semesterResults: '++id, semesterId, isManual',
      syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
      syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
      exams: '++id, subjectId, semesterId, date, [semesterId+date]',
      subtasks: '++id, itemId, done, [itemId+order]',
      tomorrowPlans: '++id, date, [date]',
      dailyNotes: '++id, date, [date]',
      eveningReviews: '++id, date, [date]',
      moneyEntries: '++id, date, categoryId, templateId, [templateId+occurrenceDate]',
      moneyCategories: '++id, archived, order',
      moneyTemplates: '++id, paused, cadence',
      ramadanSeasons: 'id, start, estimatedStart',
      ramadanDays: 'date, season, day',
      ramadanNights: 'id, season, night',
      notes: '++id, updatedAt, pinned, parentType, parentId, [parentType+parentId], createdAt',
      weeklyReviews: 'weekStart, completedAt',
      guitarCourses: '++id, archived, createdAt',
      guitarGrades: '++id, courseId, order',
      guitarModules: '++id, courseId, gradeId, order, [courseId+order]',
      guitarItems: '++id, courseId, gradeId, moduleId, order, type, status, [moduleId+order]',
      practiceLogs: '++id, date, itemId, moduleId'
    })
    // Vault (extras C): new table starts empty; stores-only upgrade.
    this.version(17).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId, completedAt',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key',
      sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
      namazLogs: 'id, date, prayer, status',
      accounts: '++id, tool, status, resetAt, updatedAt',
      recurrences: '++id, active, type',
      semesters: '++id, isCurrent, createdAt',
      subjects: '++id, semesterId, archived, [semesterId+archived]',
      slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
      attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
      assessments: '++id, semesterId, subjectId',
      semesterResults: '++id, semesterId, isManual',
      syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
      syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
      exams: '++id, subjectId, semesterId, date, [semesterId+date]',
      subtasks: '++id, itemId, done, [itemId+order]',
      tomorrowPlans: '++id, date, [date]',
      dailyNotes: '++id, date, [date]',
      eveningReviews: '++id, date, [date]',
      moneyEntries: '++id, date, categoryId, templateId, [templateId+occurrenceDate]',
      moneyCategories: '++id, archived, order',
      moneyTemplates: '++id, paused, cadence',
      ramadanSeasons: 'id, start, estimatedStart',
      ramadanDays: 'date, season, day',
      ramadanNights: 'id, season, night',
      notes: '++id, updatedAt, pinned, parentType, parentId, [parentType+parentId], createdAt',
      weeklyReviews: 'weekStart, completedAt',
      guitarCourses: '++id, archived, createdAt',
      guitarGrades: '++id, courseId, order',
      guitarModules: '++id, courseId, gradeId, order, [courseId+order]',
      guitarItems: '++id, courseId, gradeId, moduleId, order, type, status, [moduleId+order]',
      practiceLogs: '++id, date, itemId, moduleId',
      vaultItems: '++id, kind, createdAt'
    })
    // Vault search metadata (extras 7): mirrors of vault item fields without blobs.
    this.version(18).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId, completedAt',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key',
      sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
      namazLogs: 'id, date, prayer, status',
      accounts: '++id, tool, status, resetAt, updatedAt',
      recurrences: '++id, active, type',
      semesters: '++id, isCurrent, createdAt',
      subjects: '++id, semesterId, archived, [semesterId+archived]',
      slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
      attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
      assessments: '++id, semesterId, subjectId',
      semesterResults: '++id, semesterId, isManual',
      syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
      syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
      exams: '++id, subjectId, semesterId, date, [semesterId+date]',
      subtasks: '++id, itemId, done, [itemId+order]',
      tomorrowPlans: '++id, date, [date]',
      dailyNotes: '++id, date, [date]',
      eveningReviews: '++id, date, [date]',
      moneyEntries: '++id, date, categoryId, templateId, [templateId+occurrenceDate]',
      moneyCategories: '++id, archived, order',
      moneyTemplates: '++id, paused, cadence',
      ramadanSeasons: 'id, start, estimatedStart',
      ramadanDays: 'date, season, day',
      ramadanNights: 'id, season, night',
      notes: '++id, updatedAt, pinned, parentType, parentId, [parentType+parentId], createdAt',
      weeklyReviews: 'weekStart, completedAt',
      guitarCourses: '++id, archived, createdAt',
      guitarGrades: '++id, courseId, order',
      guitarModules: '++id, courseId, gradeId, order, [courseId+order]',
      guitarItems: '++id, courseId, gradeId, moduleId, order, type, status, [moduleId+order]',
      practiceLogs: '++id, date, itemId, moduleId',
      vaultItems: '++id, kind, createdAt',
      vaultMeta: '++id, kind, createdAt'
    })
  }
}

/**
 * The single database instance for this page load. The name comes from
 * lib/demo (real or demo), decided before any data access — demo mode can
 * never open the real database and vice versa.
 */
export const db = new TarteebDB(databaseName())
