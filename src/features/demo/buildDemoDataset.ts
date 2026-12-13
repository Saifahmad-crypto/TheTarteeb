import type {
  Account,
  Attendance,
  Assessment,
  DailyNote,
  EveningReview,
  Exam,
  GuitarCourse,
  GuitarItem,
  GuitarModule,
  HabitLog,
  Item,
  MoneyCategory,
  MoneyEntry,
  NamazLog,
  Note,
  PracticeLog,
  Recurrence,
  Semester,
  SemesterResult,
  Session,
  Slot,
  Subject,
  Subtask,
  SyllabusChapter,
  SyllabusUnit,
  WeeklyFocus,
  WeeklyReview
} from '../../types'
import { addDays, isoToDateKey } from '../../lib/dates'
import en from '../../i18n/locales/en.json'
import hinglish from '../../i18n/locales/hinglish.json'

/**
 * Pure demo dataset builder. Same (now, locale, seed) always produces the
 * same rows. Every date is relative to `now`: history covers the last 12
 * weeks, deadlines/exams are in the future except the few intended overdue
 * items (overdue by at most 3 days). All text comes from the `demo` locale
 * section — a generic first-year engineering student persona, no real
 * names, emails (except obvious example.com), phone numbers or places.
 */

export type DemoLocale = 'en' | 'hinglish'

export interface DemoDataset {
  items: Item[]
  subtasks: Subtask[]
  recurrences: Recurrence[]
  habitLogs: HabitLog[]
  sessions: Session[]
  semesters: Semester[]
  subjects: Subject[]
  slots: Slot[]
  attendance: Attendance[]
  assessments: Assessment[]
  semesterResults: SemesterResult[]
  syllabusUnits: SyllabusUnit[]
  syllabusChapters: SyllabusChapter[]
  exams: Exam[]
  notes: Note[]
  weeklyReviews: WeeklyReview[]
  eveningReviews: EveningReview[]
  dailyNotes: DailyNote[]
  moneyCategories: MoneyCategory[]
  moneyEntries: MoneyEntry[]
  accounts: Account[]
  guitarCourses: GuitarCourse[]
  guitarModules: GuitarModule[]
  guitarItems: GuitarItem[]
  practiceLogs: PracticeLog[]
  namazLogs: NamazLog[]
  weeklyFocus: WeeklyFocus
}

/** mulberry32: tiny deterministic PRNG. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function atTime(dateKey: string, hour: number, minute = 0): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1, hour, minute).toISOString()
}

type DemoStrings = typeof en.demo

export function buildDemoDataset(now: Date, locale: DemoLocale, seed = 17): DemoDataset {
  const t: DemoStrings = (locale === 'hinglish' ? hinglish : en).demo
  const rand = mulberry32(seed)
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)] ?? arr[0]
  const today = isoToDateKey(now.toISOString())
  const day = (offset: number) => addDays(today, offset)
  const nowIso = now.toISOString()
  const stamp = (offset: number, hour = 9) => atTime(day(offset), hour)

  // ---- Items -------------------------------------------------------------
  let itemId = 0
  const makeItem = (patch: Partial<Item> & Pick<Item, 'title'>): Item => {
    itemId += 1
    return {
      kind: 'task',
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
      guitarItemId: null,
      reminderAt: null,
      reminderTime: null,
      createdAt: stamp(-14),
      updatedAt: stamp(-1),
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
      ...patch,
      id: itemId
    }
  }

  const items: Item[] = []
  // Projects 1-3
  for (const [title, next] of [
    [t.p1Title, t.p1Next],
    [t.p2Title, t.p2Next],
    [t.p3Title, t.p3Next]
  ] as const) {
    items.push(makeItem({ kind: 'project', title, nextStep: next, createdAt: stamp(-30) }))
  }
  // Deadlines 4-7 (ids after tasks? keep simple sequential groups below)
  const tasks: Item[] = []
  const taskDefs: Array<Partial<Item> & { title: string }> = [
    { title: t.t1, scheduledFor: today, projectId: 1 }, // Today's 3
    { title: t.t2, scheduledFor: today, projectId: 2 }, // Today's 3
    { title: t.t3, scheduledFor: today, done: true, completedAt: stamp(0, 8) }, // Today's 3 done
    { title: t.t4, kind: 'lecture', watched: false, projectId: 2 },
    { title: t.t5, scheduledFor: day(-2) }, // overdue task (intended, 2 days)
    { title: t.t6, scheduledFor: day(1) },
    { title: t.t7, scheduledFor: day(2) },
    { title: t.t8, scheduledFor: day(3) },
    { title: t.t9, scheduledFor: day(4) },
    { title: t.t10, projectId: 3 },
    { title: t.t11, projectId: 1 },
    { title: t.t12, scheduledFor: day(5) },
    { title: t.t13 },
    { title: t.t14, kind: 'learning', learningStatus: 'active' },
    { title: t.bd1 },
    { title: t.bd2 },
    { title: t.bd3 }
  ]
  for (const def of taskDefs) {
    const item = makeItem({ kind: 'task', ...def })
    tasks.push(item)
    items.push(item)
  }
  const deadlineDefs: Array<Partial<Item> & { title: string }> = [
    { title: t.d1, dueDate: day(-1) }, // intended overdue, 1 day
    { title: t.d2, dueDate: day(-3) }, // intended overdue, 3 days
    { title: t.d3, dueDate: today },
    { title: t.d4, dueDate: day(6) }
  ]
  const deadlines: Item[] = []
  for (const def of deadlineDefs) {
    const item = makeItem({ kind: 'deadline', ...def })
    deadlines.push(item)
    items.push(item)
  }
  // Habits
  const habitDefs: Array<Partial<Item> & { title: string }> = [
    { title: t.h1 },
    { title: t.h2 },
    { title: t.h3 },
    { title: t.h4, habitScheduleType: 'weekly', habitTargetPerWeek: 3 }
  ]
  const habits: Item[] = []
  for (const def of habitDefs) {
    const item = makeItem({ kind: 'habit', reminderTime: '07:00', ...def })
    habits.push(item)
    items.push(item)
  }
  const [todayTask1, todayTask2, todayTaskDone] = tasks
  void deadlines

  // Subtasks on the first task and the lab-record task.
  let subtaskId = 0
  const subtasks: Subtask[] = []
  const addSubtasks = (itemIdFor: number, titles: string[], doneCount: number) => {
    titles.forEach((title, i) => {
      subtaskId += 1
      subtasks.push({
        id: subtaskId,
        itemId: itemIdFor,
        title,
        done: i < doneCount,
        order: i,
        createdAt: stamp(-6),
        updatedAt: stamp(-1)
      })
    })
  }
  if (todayTask1) addSubtasks(todayTask1.id, [t.st1, t.st2, t.st3, t.st4], 2)
  const labTask = tasks[10]
  if (labTask) addSubtasks(labTask.id, [t.st1, t.st3], 0)

  // Recurring series (2) + one already-materialised occurrence.
  const recurrences: Recurrence[] = [
    {
      id: 1,
      type: 'daily',
      interval: 1,
      weekdays: [],
      monthDay: null,
      endDate: null,
      title: t.t5,
      note: '',
      projectId: null,
      reminderTime: '18:00',
      active: true,
      createdAt: stamp(-20),
      updatedAt: stamp(-1)
    },
    {
      id: 2,
      type: 'weekly',
      interval: 1,
      weekdays: [3],
      monthDay: null,
      endDate: null,
      title: t.t13,
      note: '',
      projectId: null,
      reminderTime: '10:00',
      active: true,
      createdAt: stamp(-20),
      updatedAt: stamp(-1)
    }
  ]
  const recurringOccurrence = makeItem({
    kind: 'task',
    title: t.t5,
    scheduledFor: day(1),
    repeatId: 1,
    createdAt: stamp(-1)
  })
  items.push(recurringOccurrence)

  // ---- Habit logs (last 21 days) -----------------------------------------
  const habitLogs: HabitLog[] = []
  habits.forEach((habit, hi) => {
    if (habit.habitScheduleType === 'weekly') {
      // 3 per week for the last 3 weeks.
      for (let w = 0; w < 3; w++) {
        for (let k = 0; k < 3; k++) {
          habitLogs.push({ habitId: habit.id, date: day(-(w * 7 + k * 2 + 1)), note: '', status: 'done' })
        }
      }
      return
    }
    const streakTarget = [21, 18, 9][hi] ?? 10
    for (let back = 1; back <= 21; back++) {
      if (back > streakTarget) continue
      if (hi === 1 && back === 5) continue // one missed day breaks it
      habitLogs.push({ habitId: habit.id, date: day(-back), note: '', status: 'done' })
    }
  })

  // ---- Academics -----------------------------------------------------------
  const semesters: Semester[] = [
    { id: 1, label: t.semCurrent, isCurrent: true, createdAt: stamp(-60), archivedAt: null }
  ]
  const subjectDefs = [
    { name: t.s1Name, code: t.s1Code, credits: 4, manualAttended: 14, manualTotal: 22, attendanceTarget: 75 },
    { name: t.s2Name, code: t.s2Code, credits: 4, manualAttended: 19, manualTotal: 22, attendanceTarget: 75 },
    { name: t.s3Name, code: t.s3Code, credits: 4, manualAttended: 20, manualTotal: 22, attendanceTarget: 75 },
    { name: t.s4Name, code: t.s4Code, credits: 3, manualAttended: 17, manualTotal: 20, attendanceTarget: 75 },
    { name: t.s5Name, code: t.s5Code, credits: 2, manualAttended: 15, manualTotal: 18, attendanceTarget: 75 }
  ]
  const subjects: Subject[] = subjectDefs.map((s, i) => ({
    id: i + 1,
    semesterId: 1,
    name: s.name,
    code: s.code,
    type: i === 4 ? 'lab' : 'theory',
    credits: s.credits,
    teacher: null,
    color: '',
    archived: false,
    createdAt: stamp(-60),
    updatedAt: stamp(-2),
    attendanceTarget: s.attendanceTarget,
    manualAttended: s.manualAttended,
    manualTotal: s.manualTotal,
    grade: null
  }))

  const slots: Slot[] = []
  let slotId = 0
  const slotPlan: Array<[number, number, string, string]> = [
    // [subjectId, weekday, start, end]
    [1, 1, '09:00', '10:00'],
    [1, 3, '09:00', '10:00'],
    [1, 5, '11:00', '12:00'],
    [2, 1, '10:00', '11:00'],
    [2, 4, '09:00', '10:00'],
    [3, 2, '09:00', '10:00'],
    [3, 4, '10:00', '11:00'],
    [3, 6, '14:00', '16:00'],
    [4, 2, '11:00', '12:00'],
    [4, 5, '09:00', '10:00'],
    [5, 3, '14:00', '16:00'],
    [5, 6, '09:00', '11:00']
  ]
  for (const [subjectId, weekday, startTime, endTime] of slotPlan) {
    slotId += 1
    slots.push({ id: slotId, semesterId: 1, subjectId, weekday, startTime, endTime, room: 'Room 12' })
  }

  const attendance: Attendance[] = []
  {
    let attId = 0
    for (const slot of slots) {
      for (let back = 1; back <= 21; back++) {
        const date = day(-back)
        const weekday = new Date(atTime(date, 12)).getDay()
        if (weekday !== slot.weekday) continue
        const absentChance = slot.subjectId === 1 ? 0.45 : 0.12
        attId += 1
        attendance.push({
          id: attId,
          semesterId: 1,
          subjectId: slot.subjectId,
          slotId: slot.id ?? null,
          date,
          status: rand() < absentChance ? 'absent' : 'present',
          markedAt: stamp(-back, 20),
          updatedAt: stamp(-back, 20)
        })
      }
    }
  }

  const assessments: Assessment[] = [
    { id: 1, subjectId: 1, semesterId: 1, name: 'Class test 1', obtained: 18, max: 25, weightage: 10, createdAt: stamp(-10), updatedAt: stamp(-10) },
    { id: 2, subjectId: 1, semesterId: 1, name: 'Assignment 1', obtained: 27, max: 30, weightage: 10, createdAt: stamp(-6), updatedAt: stamp(-6) },
    { id: 3, subjectId: 3, semesterId: 1, name: 'Lab test', obtained: 22, max: 25, weightage: 15, createdAt: stamp(-4), updatedAt: stamp(-4) }
  ]
  const semesterResults: SemesterResult[] = [
    { id: 1, semesterId: null, label: t.semPrev, credits: 20, sgpa: 7.8, isManual: true, createdAt: stamp(-70), updatedAt: stamp(-70) }
  ]

  const syllabusUnits: SyllabusUnit[] = [
    { id: 1, subjectId: 1, semesterId: 1, title: t.u1, order: 0, createdAt: stamp(-40), updatedAt: stamp(-3) },
    { id: 2, subjectId: 3, semesterId: 1, title: t.u2, order: 0, createdAt: stamp(-40), updatedAt: stamp(-3) }
  ]
  const chapterDefs: Array<[number, number, string, SyllabusChapter['status']]> = [
    [1, 1, t.c1, 'revised'],
    [1, 1, t.c2, 'studied'],
    [1, 1, t.c3, 'not_started'],
    [2, 3, t.c4, 'studied'],
    [2, 3, t.c5, 'not_started'],
    [2, 3, t.c6, 'revised']
  ]
  const syllabusChapters: SyllabusChapter[] = chapterDefs.map(([unitId, subjectId, title, status], i) => ({
    id: i + 1,
    unitId,
    subjectId,
    semesterId: 1,
    title,
    note: '',
    status,
    order: i,
    createdAt: stamp(-40),
    updatedAt: stamp(-3)
  }))

  const exams: Exam[] = [
    { id: 1, subjectId: 1, semesterId: 1, kind: 'mid_sem', customName: null, date: day(9), startTime: '10:00', room: 'Hall A', notes: '', createdAt: stamp(-7), updatedAt: stamp(-7) },
    { id: 2, subjectId: 3, semesterId: 1, kind: 'end_sem', customName: null, date: day(16), startTime: '10:00', room: 'Hall A', notes: '', createdAt: stamp(-7), updatedAt: stamp(-7) }
  ]

  // ---- Focus sessions: 12 weeks, Mon-Fri rhythm + occasional Saturday -----
  const sessions: Session[] = []
  {
    const categories = ['Study', 'Skills', 'Web', 'Guitar']
    for (let back = 83; back >= 0; back--) {
      const date = day(-back)
      const weekday = new Date(atTime(date, 12)).getDay()
      if (weekday === 0) continue // Sundays off
      if (weekday === 6 && rand() < 0.6) continue // most Saturdays off
      const count = weekday === 6 ? 1 : rand() < 0.35 ? 3 : 2
      for (let k = 0; k < count; k++) {
        const category = pick(categories)
        const minutes = pick([25, 25, 50, 50, 30])
        const hour = 10 + k * 4 + Math.floor(rand() * 2)
        const startedAt = atTime(date, hour, k * 17)
        sessions.push({
          category,
          linkedTaskId: category === 'Study' && rand() < 0.4 ? (todayTask2?.id ?? null) : null,
          projectId: category === 'Study' && rand() < 0.3 ? 1 : null,
          guitarItemId: category === 'Guitar' ? 2 : null,
          startedAt,
          endedAt: new Date(new Date(startedAt).getTime() + minutes * 60_000).toISOString(),
          durationMinutes: minutes,
          type: 'focus',
          completed: true
        })
      }
    }
    // Include today so far: one finished session this morning.
    sessions.push({
      category: 'Study',
      linkedTaskId: todayTaskDone?.id ?? null,
      projectId: null,
      startedAt: stamp(0, 8),
      endedAt: stamp(0, 8),
      durationMinutes: 25,
      type: 'focus',
      completed: true,
      guitarItemId: null
    })
  }

  // ---- Reviews, daily notes ------------------------------------------------
  const mondayOf = (dateKey: string): string => {
    const dow = new Date(atTime(dateKey, 12)).getDay()
    const backToMonday = (dow + 6) % 7
    return addDays(dateKey, -backToMonday)
  }
  const thisMonday = mondayOf(today)
  const lastMonday = addDays(thisMonday, -7)
  const weeklyReviews: WeeklyReview[] = [
    {
      weekStart: lastMonday,
      completedAt: atTime(addDays(lastMonday, 6), 19),
      answers: { wentWell: t.reviewWentWell, gotInTheWay: t.reviewGotInTheWay, changeOne: t.reviewChangeOne },
      goals: [
        { id: 'demo-goal-1', text: t.goal1, done: true },
        { id: 'demo-goal-2', text: t.goal2, done: false },
        { id: 'demo-goal-3', text: t.goal3, done: true }
      ],
      focusProjectId: 2,
      snapshot: {
        focusMinutes: 320,
        focusDeltaMinutes: 45,
        goalMetDays: 4,
        tasksDone: 11,
        habitPercent: 82,
        belowTargetSubjects: [t.s1Name],
        examsNext14Days: 1,
        staleProjects: 0,
        lastWeekGoalsDone: 2,
        lastWeekGoalsTotal: 3,
        prayerLine: null
      }
    }
  ]
  const weeklyFocus: WeeklyFocus = { weekStart: thisMonday, projectId: 1, setAt: stamp(0, 8) }

  const eveningReviews: EveningReview[] = []
  for (let back = 1; back <= 5; back++) {
    if (back === 2) continue // yesterday skipped
    eveningReviews.push({ date: day(-back), done: true, updatedAt: stamp(-back, 21) })
  }
  const dailyNotes: DailyNote[] = [
    { date: today, note: t.doneTodayNote, updatedAt: stamp(0, 9) },
    { date: day(-1), note: t.reviewWentWell, updatedAt: stamp(-1, 21) }
  ]

  // ---- Notes (6) ------------------------------------------------------------
  const noteDefs: Array<[string, string, Note['parentType'], number | null, boolean, number]> = [
    [t.n1Title, t.n1Body, 'project', 1, true, 1],
    [t.n2Title, t.n2Body, null, null, true, 2],
    [t.n3Title, t.n3Body, null, null, false, 4],
    [t.n4Title, t.n4Body, 'project', 2, false, 6],
    [t.n5Title, t.n5Body, 'item', 4, false, 8],
    [t.n6Title, t.n6Body, null, null, false, 12]
  ]
  const notes: Note[] = noteDefs.map(([title, body, parentType, parentId, pinned, back], i) => ({
    id: i + 1,
    title,
    body,
    parentType,
    parentId,
    pinned,
    createdAt: stamp(-back),
    updatedAt: stamp(-back)
  }))

  // ---- Money ------------------------------------------------------------------
  const moneyCategories: MoneyCategory[] = [
    { id: 1, name: t.catFood, archived: false, order: 0 },
    { id: 2, name: t.catTravel, archived: false, order: 1 },
    { id: 3, name: t.catStudy, archived: false, order: 2 },
    { id: 4, name: t.catPocket, archived: false, order: 3 }
  ]
  const moneyEntries: MoneyEntry[] = []
  {
    let eid = 0
    const entry = (amountPaise: number, type: 'expense' | 'income', categoryId: number, offset: number, note: string) => {
      eid += 1
      moneyEntries.push({
        id: eid,
        amountPaise,
        type,
        categoryId,
        date: day(offset),
        note,
        templateId: null,
        occurrenceDate: null,
        createdAt: stamp(offset),
        updatedAt: stamp(offset)
      })
    }
    entry(6000, 'income', 4, -28, t.m4)
    entry(6000, 'income', 4, -3, t.m4)
    entry(3500, 'expense', 3, -12, t.m3)
    entry(12000, 'expense', 2, -9, t.m2)
    for (let k = 0; k < 9; k++) {
      entry(800 + Math.floor(rand() * 2200), 'expense', 1, -1 - Math.floor(rand() * 26), t.m1)
    }
    entry(2500, 'expense', 1, 0, t.m1)
  }

  // ---- Accounts (obviously fake) ----------------------------------------------
  const ts = nowIso
  const accounts: Account[] = [
    {
      id: 1,
      tool: t.a1Label,
      label: t.a1Label,
      identifier: 'student@example.com',
      plan: t.freePlan,
      status: 'available',
      resetAt: null,
      lastUsedAt: day(-1),
      notes: t.a1Notes,
      hideEmail: false,
      createdAt: stamp(-30),
      updatedAt: stamp(-1)
    },
    {
      id: 2,
      tool: t.a2Label,
      label: t.a2Label,
      identifier: 'notes.student@example.com',
      plan: t.freePlan,
      status: 'available',
      resetAt: null,
      lastUsedAt: day(-2),
      notes: t.a2Notes,
      hideEmail: true,
      createdAt: stamp(-30),
      updatedAt: stamp(-2)
    }
  ]
  void ts

  // ---- Guitar sample course ------------------------------------------------------
  const guitarCourses: GuitarCourse[] = [
    {
      id: 1,
      name: t.gCourse,
      provider: '',
      url: '',
      archived: false,
      currentItemId: 2,
      createdAt: stamp(-21),
      updatedAt: stamp(-1)
    }
  ]
  const guitarModules: GuitarModule[] = [
    {
      id: 1,
      courseId: 1,
      gradeId: null,
      title: t.gModule1,
      order: 0,
      done: false,
      checklist: [
        { id: 'demo-check-1', text: t.gCheck1, done: true },
        { id: 'demo-check-2', text: t.gCheck2, done: false }
      ],
      note: ''
    },
    {
      id: 2,
      courseId: 1,
      gradeId: null,
      title: t.gModule2,
      order: 1,
      done: false,
      checklist: [],
      note: ''
    }
  ]
  const guitarItems: GuitarItem[] = [
    { id: 1, courseId: 1, gradeId: null, moduleId: 1, title: t.gLesson1, type: 'lesson', status: 'comfortable', url: '', targetBpm: null, order: 0 },
    { id: 2, courseId: 1, gradeId: null, moduleId: 1, title: t.gLesson2, type: 'lesson', status: 'practising', url: '', targetBpm: 60, order: 1 },
    { id: 3, courseId: 1, gradeId: null, moduleId: 1, title: t.gPractice1, type: 'practice', status: 'watched', url: '', targetBpm: 80, order: 2 },
    { id: 4, courseId: 1, gradeId: null, moduleId: 2, title: t.gLesson3, type: 'lesson', status: 'notStarted', url: '', targetBpm: null, order: 0 },
    { id: 5, courseId: 1, gradeId: null, moduleId: 2, title: t.gSong1, type: 'song', status: 'notStarted', url: '', targetBpm: 90, order: 1 }
  ]
  const practiceLogs: PracticeLog[] = []
  for (let k = 0; k < 5; k++) {
    practiceLogs.push({
      id: k + 1,
      date: day(-2 - k * 2),
      minutes: 20 + Math.floor(rand() * 20),
      itemId: 2,
      moduleId: 1,
      bpm: 60 + k * 5,
      metricLabel: k === 0 ? t.metricChordChanges : '',
      metricValue: k === 0 ? 8 : null,
      metricUnit: k === 0 ? '/min' : '',
      note: t.gLogNote,
      createdAt: stamp(-2 - k * 2, 18)
    })
  }

  // ---- Namaz marks: last 7 days ---------------------------------------------------
  const namazLogs: NamazLog[] = []
  {
    const prayers = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
    for (let back = 1; back <= 7; back++) {
      for (const prayer of prayers) {
        // A few honest gaps: no row means not marked.
        if ((back === 3 && prayer === 'fajr') || (back === 5 && prayer === 'isha')) continue
        const status = rand() < 0.12 ? 'qaza' : rand() < 0.3 ? 'jamaat' : 'ontime'
        namazLogs.push({
          id: `${day(-back)}:${prayer}`,
          date: day(-back),
          prayer,
          status,
          markedAt: stamp(-back, 22)
        })
      }
    }
  }

  return {
    items,
    subtasks,
    recurrences,
    habitLogs,
    sessions,
    semesters,
    subjects,
    slots,
    attendance,
    assessments,
    semesterResults,
    syllabusUnits,
    syllabusChapters,
    exams,
    notes,
    weeklyReviews,
    eveningReviews,
    dailyNotes,
    moneyCategories,
    moneyEntries,
    accounts,
    guitarCourses,
    guitarModules,
    guitarItems,
    practiceLogs,
    namazLogs,
    weeklyFocus
  }
}
