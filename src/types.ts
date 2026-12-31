export type ItemKind = 'task' | 'deadline' | 'habit' | 'lecture' | 'project' | 'learning'

/** App language. `hinglish` is Roman-script Hinglish. */
export type AppLanguage = 'en' | 'hinglish'

/** UI theme preference. `system` follows prefers-color-scheme live. */
export type ThemePreference = 'light' | 'dark' | 'system'

export type LearningStatus = 'queued' | 'active' | 'done'

export interface Item {
  id: number
  kind: ItemKind
  title: string
  note: string
  projectId: number | null
  /** YYYY-MM-DD, deadlines only */
  dueDate: string | null
  /** YYYY-MM-DD when picked for Today's 3 */
  scheduledFor: string | null
  done: boolean
  /** Optional priority level */
  priority?: 'low' | 'medium' | 'high'
  /** ISO timestamp */
  completedAt: string | null
  /** Pinned next step, projects only */
  nextStep: string | null
  /** Lectures only */
  watched: boolean
  /** Learning queue only */
  learningStatus: LearningStatus | null
  /** Projects only — paused projects stay safe but leave the active list */
  paused: boolean
  /** One-off reminder, ISO timestamp (tasks, deadlines, lectures, habits) */
  /** Guitar item linked to this task (Phase 17d), if created from a lesson. */
  guitarItemId?: number | null
  reminderAt: string | null
  /** Daily reminder time for habits, HH:MM (24h) */
  reminderTime: string | null
  createdAt: string
  updatedAt: string
  /** Recurring series id (tasks/deadlines only). null = one-off. */
  repeatId: number | null
  /** Missed occurrence counter on the latest open occurrence. */
  repeatMissedCount: number
  /** Syllabus chapter this task was created from. */
  syllabusChapterId: number | null
  /** Time block start: local wall-clock "YYYY-MM-DDTHH:MM". null = unscheduled. */
  scheduledStart: string | null
  /** Time block length in minutes. null = not a block. */
  durationMin: number | null
  /** Habit schedule: missing/null = every day (legacy default). */
  habitScheduleType: 'daily' | 'weekly' | 'weekdays' | null
  /** Weekly target count 1-7 (weekly habits). */
  habitTargetPerWeek: number | null
  /** Weekdays 0-6 for weekday habits. */
  habitWeekdays: number[] | null
  /** Habit paused until this YYYY-MM-DD (inclusive). */
  pausedUntil: string | null
  /** Archived habits stay recorded but leave the lists. */
  archived: boolean
}

export type NewItem = Omit<Item, 'id' | 'repeatId' | 'repeatMissedCount'>

export interface HabitLog {
  id?: number
  habitId: number
  /** YYYY-MM-DD */
  date: string
  /** Short per-day note (habit detail screen). */
  note: string
  /** 'done' | 'skipped'. Missing on old rows means 'done'. */
  status: 'done' | 'skipped'
}

export interface Meta {
  key: string
  value: string
}

export type SessionType = 'focus' | 'break'

export interface Session {
  id?: number
  category: string
  linkedTaskId: number | null
  /** Project the session belongs to (from linked task or direct link) */
  projectId: number | null
  /** Guitar item linked for a Guitar-category session, if any. */
  guitarItemId?: number | null
  /** ISO timestamp */
  startedAt: string
  /** ISO timestamp */
  endedAt: string | null
  durationMinutes: number
  type: SessionType
  completed: boolean
}

export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
export type NamazExtraKey = 'tahajjud' | 'duha' | 'witr' | 'quran'
export type NamazKey = PrayerKey | NamazExtraKey
export type NamazStatus = 'ontime' | 'jamaat' | 'qaza' | 'done'

/** Prayer marks are keyed by `date:prayer` so a day can be edited safely. */
export interface NamazLog {
  id: string
  /** YYYY-MM-DD of the prayer day */
  date: string
  prayer: NamazKey
  status: NamazStatus
  markedAt: string
}

export type NamazLocationMode = 'city' | 'manual' | 'geolocation'
export type NamazMadhab = 'hanafi' | 'shafi'
export type NamazTimeFormat = '12h' | '24h'
export type CalculationMethodKey =
  | 'Karachi'
  | 'MuslimWorldLeague'
  | 'UmmAlQura'
  | 'Egyptian'
  | 'NorthAmerica'
  | 'Dubai'
  | 'Qatar'
  | 'Kuwait'
  | 'Singapore'
  | 'Turkey'
  | 'Tehran'
  | 'MoonsightingCommittee'

export interface PrayerAdjustments {
  fajr: number
  dhuhr: number
  asr: number
  maghrib: number
  isha: number
}

export interface NamazSettings {
  locationMode: NamazLocationMode
  cityId: string
  locationLabel: string
  latitude: number
  longitude: number
  /** IANA timezone used to display prayer times */
  timezone: string
  method: CalculationMethodKey
  madhab: NamazMadhab
  adjustments: PrayerAdjustments
  timeFormat: NamazTimeFormat
  showExtras: boolean
  autoPauseFocus: boolean
  includeInSummary: boolean
  /** ICS VALARM minutes before prayer */
  icsReminderMinutes: number
}

export interface Settings {
  focusMinutes: number
  shortBreakMinutes: number
  longBreakMinutes: number
  /** Long break after this many focus sessions */
  longBreakEvery: number
  sound: boolean
  vibration: boolean
  /** 0 = Sunday, 1 = Monday */
  weekStartsOn: number
  categories: string[]
  namaz: NamazSettings
  /** Ghar par interactive desk illustration; false = simple list view. */
  deskView: boolean
  /** Show every desk hotspot label at once. */
  showDeskLabels: boolean
  /** First-run tutorial has been seen (or skipped). */
  onboardingDone: boolean
  /** UI language. Missing on old settings/backups, normalized to English. */
  language: AppLanguage
  /** UI theme. Missing on old settings/backups, normalized to `system`. */
  theme: ThemePreference
  /** Dark theme uses true blacks (AMOLED-friendly). */
  amoledBlack: boolean
  /** How many minutes before a reminder's time to nudge (0 = on time). */
  reminderLeadMinutes: number
  /** Hide Home banners, tips and contextual nudges (only essentials). */
  quietMode: boolean
  /** When set (ISO datetime), the data summary card has been seen/dismissed. */
  dataSummarySeenAt: string | null
  /** Academics preferences. */
  academics: AcademicsSettings
  /** Voice typing preferences for brain dump. */
  voice: VoiceSettings
  /** Weekly share card preferences. */
  shareCard: ShareCardSettings
  /** Refresh corner (ambient sounds, breaks, metronome) preferences. */
  refresh: RefreshSettings
  /** Smart quick add (brain dump parsing) preferences. */
  quickAdd: { smartParsing: boolean }
  /** Keyboard shortcuts on/off. */
  shortcuts: { enabled: boolean }
  /** Swipe haptic feedback on/off. */
  swipe: { haptics: boolean }
  /** Last app version the user saw "What's new" for. */
  lastSeenVersion: string | null
  /** Today timeline preferences. */
  timeline: TimelineSettings
  /** Money tracker preferences. */
  money: MoneySettings
  /** Insights preferences. */
  insights: InsightsSettings
  /** Ramadan mode preferences. */
  ramadan: RamadanSettings
  /** Celebrations preferences (never for worship data). */
  celebrations: CelebrationsSettings
  /** Daily focus goal, current configuration. */
  focusGoal: FocusGoalSettings
  /** Goal changes with effective dates; past days judge against their own entry. */
  focusGoalHistory: FocusGoalEntry[]
  /** Home-screen app icon badge (Badging API). Off by default. */
  appBadge: boolean
  /** Weekly review schedule and prayer-line inclusion. */
  weeklyReview: WeeklyReviewSettings
  /** Home base-card order/visibility (Phase 18b). */
  homeLayout: HomeLayoutSettings
  /** Accent colour preset id (extras 3). */
  accentColor: AccentColorId
  /** Base font-size preset id (extras 4). */
  fontSize: FontSizeId
  /** Daily automatic backup to a chosen folder (extras 7). */
  autoBackupEnabled: boolean
  /** Manual reduce-motion override (extras 11). */
  reduceMotion: boolean
  /** Optional display name used in the Home greeting (extras 6). */
  displayName: string
  /** Optional-module switches and local usage hints (Phase 18a). */
  modules: ModulesSettings
}

export interface ModulesSettings {
  /** Missing/false means the module is off; unknown ids stay on. */
  enabled: Record<string, boolean>
  /** The new-user "What will you use Tarteeb for?" card is finished. */
  onboardingChoiceDone: boolean
  /** The one-time "Tidy your app" Home card has been dismissed. */
  tidyCardSeen: boolean
  /** Local-only date of last use per optional module. */
  lastUsed: Record<string, string>
  /** Per-module snooze for the quiet usage hint. */
  hintDismissedUntil: Record<string, string>
}

export type AccentColorId = 'crimson' | 'blue' | 'green' | 'violet' | 'amber'

export type FontSizeId = 'normal' | 'large' | 'xlarge'

export type HomeCardId = 'todaysThree' | 'deadlines' | 'habits' | 'namaz'

/** A saved photo, file or link in the Vault (extras C). Videos are excluded by design. */
/** Blob-free mirror of a VaultItem for fast search (extras 7). */
export interface VaultMeta {
  id: number
  kind: VaultItem['kind']
  name: string
  note: string
  url?: string
  size: number
  mimeType: string
  createdAt: string
}

export interface VaultItem {
  id?: number
  kind: 'photo' | 'file' | 'link'
  /** Display name (file name, or link host/title). */
  name: string
  /** Attachment blob for photo/file; absent for links. Stored on-device only. */
  blob?: Blob
  mimeType: string
  size: number
  /** External URL for link items. */
  url?: string
  note: string
  createdAt: string
}

export interface HomeLayoutSettings {
  /** Base cards in display order. */
  order: HomeCardId[]
  /** Base cards hidden by the user on Home. */
  hidden: HomeCardId[]
  /** Contextual card id -> last date (YYYY-MM-DD) it stays hidden ("Hide for today"). */
  hideContextualUntil: Record<string, string>
}

export interface WeeklyReviewSettings {
  enabled: boolean
  /** getDay() numbering: 0 = Sunday … 6 = Saturday. */
  day: number
  /** HH:MM local time. */
  time: string
  includePrayer: boolean
}

/** Weekdays use JS getDay() numbering: 0 = Sunday … 6 = Saturday. */
export interface FocusGoalSettings {
  enabled: boolean
  minutes: number
  weekdays: number[]
}

export interface FocusGoalEntry {
  /** YYYY-MM-DD from which this goal applies. */
  from: string
  minutes: number
  weekdays: number[]
  enabled: boolean
}

export interface CelebrationsSettings {
  enabled: boolean
  /** Last date (YYYY-MM-DD) the 3/3 celebration fired. */
  lastThreeDate: string | null
  /** One-time milestone flags, remembered once each has been shown. */
  firstFocus: boolean
  firstAllHabits: boolean
  streak7: boolean
  streak14: boolean
  streak30: boolean
  streak60: boolean
  streak100: boolean
  firstBackup: boolean
  syllabus100: boolean
  /** Last date (YYYY-MM-DD) the daily-goal celebration fired. */
  goalMetDate: string | null
}

export interface TimelineSettings {
  /** "HH:MM" local day start. */
  dayStart: string
  /** "HH:MM" local day end. */
  dayEnd: string
  /** Snap grid in minutes. */
  snapMinutes: number
  /** Default block length in minutes. */
  defaultBlockMinutes: number
  /** Show Hijri dates in the month calendar. */
  showHijri: boolean
}

export type AmbientId = 'rain' | 'brown' | 'white' | 'pink' | 'fan' | 'wind'

export interface MetronomePreset {
  name: string
  bpm: number
  beatsPerBar: number
}

export interface RefreshSettings {
  ambient: {
    /** Last volume 0-100 per sound. */
    mix: Record<AmbientId, number>
    /** The mix that was playing last time. */
    active: AmbientId[]
    master: number
    sleepMinutes: 0 | 15 | 30 | 60
    autoplayOnFocus: boolean
    stopAtBreak: boolean
  }
  metronome: {
    bpm: number
    beatsPerBar: number
    subdivision: 'quarter' | 'eighth'
    accent: boolean
    sound: 'click' | 'wood'
    volume: number
    vibration: boolean
    presets: MetronomePreset[]
  }
  showBreakSuggestions: boolean
}

/** Voice input (Web Speech API) preferences for the brain dump. */
export interface VoiceSettings {
  /** Voice typing on/off. */
  enabled: boolean
  /** Recognition language: 'en-IN' or 'hi-IN'. */
  lang: 'en-IN' | 'hi-IN'
}

/** Weekly share card preferences. */
export interface ShareCardSettings {
  /** Include namaz total (x/35) on the card. */
  showNamaz: boolean
  /** Include top task titles on the card. */
  showTaskTitles: boolean
  /** Include guitar minutes (minutes only, no titles/links) on the card. */
  guitarMinutes: boolean
  /** Card colour scheme. */
  cardTheme: 'light' | 'dark'
  /** Visual style preset for the share card. */
  cardStyle?: 'classic' | 'minimal' | 'bold' | 'editorial'
}

export interface MoneySettings {
  /** ISO currency code, e.g. INR. */
  currency: string
  /** Monthly budget in paise (smallest unit), or null. */
  monthlyBudgetPaise: number | null
  /** Show amounts as dots until tapped. */
  hideAmounts: boolean
  /** Last-used category id. */
  lastCategoryId: number | null
}

export interface InsightsSettings {
  /** Include the neutral namaz card. */
  includeNamaz: boolean
}

export type RamadanMode = 'auto' | 'on' | 'off'
export type RamadanQuranTarget = 'days' | 'pages'
export type RamadanFastStatus = 'fasting' | 'not'
export type RamadanTaraweeh = 'none' | 'some' | '8' | '20' | 'masjid'

/** Preferences only. Per-season dates live in the `ramadanSeasons` table. */
export interface RamadanSettings {
  mode: RamadanMode
  /** Minutes before Fajr that sehri ends. Default 10. */
  sehriMarginMin: number
  /** Minutes added to Maghrib for iftar. Default 0. */
  iftarAdjustMin: number
  quranTotalPages: number
  quranTargetMode: RamadanQuranTarget
  quranTargetDays: number
  quranPagesPerDay: number
  icsSehriAlarmMin: number
  icsIftarAlarmMin: number
  taraweehInIcs: boolean
  pauseAtSehriIftar: boolean
  weeklyIncludeRamadan: boolean
  /** Never on the share card unless the user explicitly turns it on. */
  shareIncludeRamadan: boolean
  /** Editable "Qaza to make up" counter. */
  qazaCount: number
  /** Manual day 1 for devices without a Hijri calendar in Intl. */
  manualStart: string | null
  /** Season id whose "Ramadan is near" prompt was dismissed. */
  autoPromptDismissedFor: string | null
}

/** One Ramadan per Hijri year. Old seasons are kept read-only in History. */
export interface RamadanSeason {
  /** Hijri year, e.g. '1448'. */
  id: string
  /** calendar-derived day 1 (before local moon-sighting shift). */
  estimatedStart: string
  /** YYYY-MM-DD actually used, after shift or manual entry. */
  start: string
  /** Local moon-sighting shift, -2..+2. */
  shift: number
  /** Manually entered day 1, if any. */
  manualStart: string | null
  /** 29 or 30 once known; null means the app does not assume. */
  monthLength: 29 | 30 | null
  eidDate: string | null
  eidMark: 'tomorrow' | 'today' | null
  setupDone: boolean
  summary: RamadanMonthSummary | null
  createdAt: string
  updatedAt: string
}

export interface RamadanMonthSummary {
  season: string
  days: number
  fasts: number
  notFasting: number
  qazaAtEnd: number
  pagesRead: number
  juzTicked: number
  nightsMarked: number
  sadaqah: number
  generatedAt: string
}

/** A single Gregorian date within a Ramadan season. */
export interface RamadanDay {
  /** YYYY-MM-DD (local calendar date key). */
  date: string
  season: string
  /** Ramadan day number, 1..30. */
  day: number
  fast: RamadanFastStatus | null
  sehriDone: boolean
  iftarDone: boolean
  taraweeh: RamadanTaraweeh | null
  quranPages: number
  /** Current Juz, 1..30, or null. */
  juz: number | null
  sadaqah: boolean
  sadaqahNote: string
  /** Eid day only. */
  eidFitrSadaqah: boolean
  updatedAt: string
}

/** A night belongs to the Hijri day that starts at Maghrib the evening before. */
export interface RamadanNight {
  /** `${season}-${night}`, e.g. '1448-21'. */
  id: string
  season: string
  /** 21..30. */
  night: number
  qiyam: boolean
  quran: boolean
  dua: boolean
  dhikr: boolean
  updatedAt: string
}

export interface MoneyEntry {
  id?: number
  /** Integer smallest unit (paise) — never fractional. */
  amountPaise: number
  type: 'expense' | 'income'
  categoryId: number
  /** YYYY-MM-DD */
  date: string
  note: string
  templateId: number | null
  occurrenceDate: string | null
  createdAt: string
  updatedAt: string
}

export interface MoneyCategory {
  id?: number
  name: string
  archived: boolean
  order: number
}

export interface MoneyTemplate {
  id?: number
  amountPaise: number
  type: 'expense' | 'income'
  categoryId: number
  note: string
  cadence: 'weekly' | 'monthly'
  /** YYYY-MM-DD anchor (first occurrence). */
  startDate: string
  paused: boolean
  createdAt: string
  updatedAt: string
}

export interface WeeklyFocus {
  /** YYYY-MM-DD (week start) */
  weekStart: string
  projectId: number | null
  setAt: string
}

export type AccountStatus = 'available' | 'limit' | 'resetting'

/** Tool/account metadata only. Never store passwords, API keys or tokens. */
export interface Account {
  id: number
  tool: string
  label: string
  identifier: string
  plan: string
  status: AccountStatus
  /** ISO timestamp when the limit resets */
  resetAt: string | null
  /** YYYY-MM-DD (approximate) */
  lastUsedAt: string | null
  notes: string
  hideEmail: boolean
  createdAt: string
  updatedAt: string
}

export type Page =
  | 'home'
  | 'chat'
  | 'profile'
  | 'shared'
  | 'focus'
  | 'week'
  | 'later'
  | 'projects'
  | 'learning'
  | 'done'
  | 'settings'
  | 'backup'
  | 'namaz'
  | 'accounts'
  | 'about'
  | 'academics'
  | 'eveningReview'
  | 'consistency'
  | 'refresh'
  | 'whatsnew'
  | 'timeline'
  | 'insights'
  | 'money'
  | 'habit'
  | 'ramadan'
  | 'ramadanHistory'
  | 'notes'
  | 'weeklyReview'
  | 'guitar'
  | 'apps'
  | 'deadlines'
  | 'vault'

export type GuitarItemType = 'lesson' | 'practice' | 'song' | 'exercise' | 'other'
export type GuitarItemStatus = 'notStarted' | 'watched' | 'practising' | 'comfortable'

export interface GuitarCourse {
  id?: number
  name: string
  provider: string
  url: string
  archived: boolean
  /** "I am here" pointer: the current item of this course. */
  currentItemId: number | null
  createdAt: string
  updatedAt: string
}

export interface GuitarGrade {
  id?: number
  courseId: number
  title: string
  order: number
}

export interface GuitarChecklistRow {
  id: string
  text: string
  done: boolean
  /** Optional priority level */
  priority?: 'low' | 'medium' | 'high'
}

export interface GuitarModule {
  id?: number
  courseId: number
  gradeId: number | null
  title: string
  order: number
  done: boolean
  /** Optional priority level */
  priority?: 'low' | 'medium' | 'high'
  checklist: GuitarChecklistRow[]
  note: string
}

export interface GuitarItem {
  id?: number
  courseId: number
  gradeId: number | null
  moduleId: number
  title: string
  type: GuitarItemType
  status: GuitarItemStatus
  url: string
  targetBpm: number | null
  order: number
}

export interface PracticeLog {
  id?: number
  /** YYYY-MM-DD */
  date: string
  minutes: number
  itemId: number | null
  moduleId: number | null
  bpm: number | null
  metricLabel: string
  metricValue: number | null
  metricUnit: string
  note: string
  createdAt: string
}

export type NoteParentType = 'project' | 'subject' | 'chapter' | 'item'

export interface Note {
  id?: number
  title: string
  body: string
  parentType: NoteParentType | null
  parentId: number | null
  pinned: boolean
  createdAt: string
  updatedAt: string
}

export interface WeeklyReviewGoal {
  id: string
  text: string
  done: boolean
  /** Optional priority level */
  priority?: 'low' | 'medium' | 'high'
}

export interface WeeklyReviewSnapshot {
  focusMinutes: number
  focusDeltaMinutes: number
  goalMetDays: number
  tasksDone: number
  habitPercent: number
  belowTargetSubjects: string[]
  examsNext14Days: number
  staleProjects: number
  lastWeekGoalsDone: number
  lastWeekGoalsTotal: number
  prayerLine: string | null
}

export interface WeeklyReview {
  /** Week start (YYYY-MM-DD, per weekStartsOn) this review belongs to. */
  weekStart: string
  completedAt: string | null
  answers: { wentWell: string; gotInTheWay: string; changeOne: string }
  goals: WeeklyReviewGoal[]
  focusProjectId: number | null
  snapshot: WeeklyReviewSnapshot | null
}

export type SubjectType = 'theory' | 'lab'

export interface Semester {
  id?: number
  label: string
  isCurrent: boolean
  createdAt: string
  archivedAt: string | null
}

export interface Subject {
  id?: number
  semesterId: number
  name: string
  code: string
  type: SubjectType
  credits: number
  teacher: string | null
  color: string
  archived: boolean
  createdAt: string
  updatedAt: string
  attendanceTarget: number | null
  manualAttended: number
  manualTotal: number
  grade: string | null
}

export interface Slot {
  id?: number
  semesterId: number
  subjectId: number
  /** 0 = Sunday ... 6 = Saturday */
  weekday: number
  startTime: string // HH:MM
  endTime: string // HH:MM
  room: string | null
}

export type AttendanceStatus = 'present' | 'absent' | 'cancelled'

export interface Attendance {
  id?: number
  semesterId: number
  subjectId: number
  slotId: number | null
  /** YYYY-MM-DD */
  date: string
  status: AttendanceStatus
  markedAt: string
  updatedAt: string
}

export interface Assessment {
  id?: number
  semesterId: number
  subjectId: number
  name: string
  obtained: number
  max: number
  weightage: number
  createdAt: string
  updatedAt: string
}

export interface SemesterResult {
  id?: number
  semesterId: number | null // null = manual past entry
  label: string
  credits: number
  sgpa: number
  isManual: boolean
  createdAt: string
  updatedAt: string
}

export type SyllabusStatus = 'not_started' | 'studied' | 'revised'

export interface SyllabusUnit {
  id?: number
  subjectId: number
  semesterId: number
  title: string
  order: number
  createdAt: string
  updatedAt: string
}

export interface SyllabusChapter {
  id?: number
  unitId: number
  subjectId: number
  semesterId: number
  title: string
  note: string
  status: SyllabusStatus
  order: number
  createdAt: string
  updatedAt: string
}

export type ExamKind = 'mid_sem' | 'end_sem' | 'lab_viva' | 'other'

export interface Exam {
  id?: number
  subjectId: number
  semesterId: number
  kind: ExamKind
  /** Used only when kind === 'other'. */
  customName: string | null
  /** YYYY-MM-DD */
  date: string
  /** HH:MM, optional */
  startTime: string | null
  room: string | null
  notes: string
  createdAt: string
  updatedAt: string
}

export interface Subtask {
  id?: number
  itemId: number
  title: string
  done: boolean
  /** Optional priority level */
  priority?: 'low' | 'medium' | 'high'
  order: number
  createdAt: string
  updatedAt: string
}

/** A plan saved for a future date: which item ids load into Today's 3. */
export interface TomorrowPlan {
  id?: number
  /** YYYY-MM-DD this plan is for */
  date: string
  /** Item ids to schedule, in preferred order */
  itemIds: number[]
  createdAt: string
  updatedAt: string
}

/** "Today in one line" free-text note, one per date. */
export interface DailyNote {
  id?: number
  /** YYYY-MM-DD */
  date: string
  note: string
  updatedAt: string
}

/** Evening-review completion state per date. */
export interface EveningReview {
  id?: number
  /** YYYY-MM-DD */
  date: string
  done: boolean
  /** Optional priority level */
  priority?: 'low' | 'medium' | 'high'
  updatedAt: string
}

export interface Recurrence {
  id?: number
  type: 'daily' | 'weekly' | 'monthly' | 'every_n_days' | 'every_n_weeks'
  interval: number
  weekdays: number[]
  monthDay: number | null
  endDate: string | null
  title: string
  note: string
  projectId: number | null
  reminderTime: string | null
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface AcademicsReminderSettings {
  /** HH:MM in the phone's local time. */
  dailyTime: string
  /** 0 = Sunday ... 6 = Saturday. Empty is normalized to Mon-Sat. */
  dailyDays: number[]
  /** Minutes before class start for the calendar alarm. */
  classMinutes: number
  /** Optional last day of classes, YYYY-MM-DD. */
  classUntil: string | null
  /** Incremented each export so re-importing updates the same events. */
  sequence: number
}

export interface AcademicsSettings {
  defaultAttendanceTarget: number
  showSunday: boolean
  gradeScale: Array<{ grade: string; point: number }>
  percentageMultiplier: number
  reminders: AcademicsReminderSettings
}
