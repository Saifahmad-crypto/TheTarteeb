import type {
  AcademicsReminderSettings,
  AcademicsSettings,
  AmbientId,
  CalculationMethodKey,
  CelebrationsSettings,
  FocusGoalEntry,
  FocusGoalSettings,
  InsightsSettings,
  MetronomePreset,
  MoneySettings,
  NamazSettings,
  PrayerAdjustments,
  RamadanSettings,
  RefreshSettings,
  Settings,
  ShareCardSettings,
  ThemePreference,
  TimelineSettings,
  VoiceSettings,
  WeeklyReviewSettings
} from '../types'
import { CITIES, DEFAULT_CITY_ID, findCity } from '../features/namaz/cities'
import { allModulesEnabled, normalizeModulesSettings } from '../modules/registry'
import { DEFAULT_HOME_LAYOUT, normalizeHomeLayout } from './homeLayout'

export const SETTINGS_KEY = 'settings'

export const DEFAULT_CATEGORIES = ['Study', 'Guitar', 'Web', 'Skills']

export const CALCULATION_METHODS: Array<{ key: CalculationMethodKey; label: string }> = [
  { key: 'Karachi', label: 'Karachi (Univ. of Islamic Sciences)' },
  { key: 'MuslimWorldLeague', label: 'Muslim World League' },
  { key: 'UmmAlQura', label: 'Umm al-Qura, Makkah' },
  { key: 'Egyptian', label: 'Egyptian General Authority' },
  { key: 'NorthAmerica', label: 'ISNA (North America)' },
  { key: 'Dubai', label: 'Dubai' },
  { key: 'Qatar', label: 'Qatar' },
  { key: 'Kuwait', label: 'Kuwait' },
  { key: 'Singapore', label: 'Singapore' },
  { key: 'Turkey', label: 'Turkey (Diyanet)' },
  { key: 'Tehran', label: 'Tehran' },
  { key: 'MoonsightingCommittee', label: 'Moonsighting Committee' }
]

const METHOD_KEYS = CALCULATION_METHODS.map((method) => method.key)

export function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
  } catch {
    return 'Asia/Kolkata'
  }
}

const defaultCity = findCity(DEFAULT_CITY_ID) ?? CITIES[0]

export const DEFAULT_NAMAZ_SETTINGS: NamazSettings = {
  locationMode: 'city',
  cityId: defaultCity.id,
  locationLabel: `${defaultCity.name}, ${defaultCity.state}`,
  latitude: defaultCity.latitude,
  longitude: defaultCity.longitude,
  timezone: defaultCity.timezone,
  method: 'Karachi',
  madhab: 'hanafi',
  adjustments: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  timeFormat: '12h',
  showExtras: false,
  autoPauseFocus: false,
  includeInSummary: false,
  icsReminderMinutes: 10
}

export const DEFAULT_ACADEMICS_REMINDERS: AcademicsReminderSettings = {
  dailyTime: '18:00',
  dailyDays: [1, 2, 3, 4, 5, 6],
  classMinutes: 10,
  classUntil: null,
  sequence: 0
}

export const DEFAULT_ACADEMICS_SETTINGS: AcademicsSettings = {
  defaultAttendanceTarget: 75,
  showSunday: false,
  gradeScale: [
    { grade: 'O', point: 10 },
    { grade: 'A+', point: 9 },
    { grade: 'A', point: 8 },
    { grade: 'B+', point: 7 },
    { grade: 'B', point: 6 },
    { grade: 'C', point: 5 },
    { grade: 'P', point: 4 },
    { grade: 'F', point: 0 }
  ],
  percentageMultiplier: 9.5,
  reminders: DEFAULT_ACADEMICS_REMINDERS
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  enabled: true,
  lang: 'en-IN'
}

export const DEFAULT_SHARE_CARD_SETTINGS: ShareCardSettings = {
  showNamaz: false,
  showTaskTitles: false,
  guitarMinutes: false,
  cardTheme: 'light'
}

export const DEFAULT_MONEY_SETTINGS: MoneySettings = {
  currency: 'INR',
  monthlyBudgetPaise: null,
  hideAmounts: false,
  lastCategoryId: null
}

export const DEFAULT_INSIGHTS_SETTINGS: InsightsSettings = {
  includeNamaz: false
}

export const DEFAULT_RAMADAN_SETTINGS: RamadanSettings = {
  mode: 'auto',
  sehriMarginMin: 10,
  iftarAdjustMin: 0,
  quranTotalPages: 604,
  quranTargetMode: 'days',
  quranTargetDays: 30,
  quranPagesPerDay: 20,
  icsSehriAlarmMin: 30,
  icsIftarAlarmMin: 10,
  taraweehInIcs: false,
  pauseAtSehriIftar: true,
  weeklyIncludeRamadan: true,
  shareIncludeRamadan: false,
  qazaCount: 0,
  manualStart: null,
  autoPromptDismissedFor: null
}

export const DEFAULT_REFRESH_SETTINGS: RefreshSettings = {
  ambient: {
    mix: { rain: 60, brown: 60, white: 50, pink: 50, fan: 50, wind: 50 },
    active: [],
    master: 80,
    sleepMinutes: 0,
    autoplayOnFocus: false,
    stopAtBreak: true
  },
  metronome: {
    bpm: 90,
    beatsPerBar: 4,
    subdivision: 'quarter',
    accent: true,
    sound: 'click',
    volume: 60,
    vibration: false,
    presets: []
  },
  showBreakSuggestions: true
}

export const DEFAULT_CELEBRATIONS_SETTINGS: CelebrationsSettings = {
  enabled: true,
  lastThreeDate: null,
  firstFocus: false,
  firstAllHabits: false,
  streak7: false,
  streak14: false,
  streak30: false,
  streak60: false,
  streak100: false,
  firstBackup: false,
  syllabus100: false,
  goalMetDate: null
}

export const DEFAULT_FOCUS_GOAL: FocusGoalSettings = {
  enabled: false,
  minutes: 60,
  weekdays: [0, 1, 2, 3, 4, 5, 6]
}

export const DEFAULT_WEEKLY_REVIEW: WeeklyReviewSettings = {
  enabled: true,
  day: 0,
  time: '18:00',
  includePrayer: false
}

export const DEFAULT_SETTINGS: Settings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakEvery: 4,
  sound: true,
  vibration: true,
  weekStartsOn: 1,
  categories: DEFAULT_CATEGORIES,
  namaz: DEFAULT_NAMAZ_SETTINGS,
  deskView: true,
  showDeskLabels: false,
  onboardingDone: false,
  language: 'en',
  theme: 'system',
  amoledBlack: false,
  reminderLeadMinutes: 0,
  quietMode: false,
  dataSummarySeenAt: null,
  academics: DEFAULT_ACADEMICS_SETTINGS,
  voice: DEFAULT_VOICE_SETTINGS,
  shareCard: DEFAULT_SHARE_CARD_SETTINGS,
  refresh: DEFAULT_REFRESH_SETTINGS,
  quickAdd: { smartParsing: true },
  shortcuts: { enabled: true },
  swipe: { haptics: true },
  lastSeenVersion: null,
  timeline: {
    dayStart: '05:00',
    dayEnd: '23:00',
    snapMinutes: 15,
    defaultBlockMinutes: 30,
    showHijri: false
  },
  money: DEFAULT_MONEY_SETTINGS,
  insights: DEFAULT_INSIGHTS_SETTINGS,
  ramadan: DEFAULT_RAMADAN_SETTINGS,
  celebrations: DEFAULT_CELEBRATIONS_SETTINGS,
  focusGoal: DEFAULT_FOCUS_GOAL,
  focusGoalHistory: [],
  appBadge: false,
  weeklyReview: DEFAULT_WEEKLY_REVIEW,
  homeLayout: DEFAULT_HOME_LAYOUT,
  accentColor: 'blue',
  fontSize: 'normal',
  autoBackupEnabled: false,
  reduceMotion: false,
  displayName: '',
  modules: {
    enabled: allModulesEnabled(),
    onboardingChoiceDone: false,
    tidyCardSeen: false,
    lastUsed: {},
    hintDismissedUntil: {}
  }
}


function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n)))
}

function isValidDateKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

export function normalizeTheme(value: unknown): ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system' ? value : 'system'
}

const TIMEZONE_PATTERN = /^(?:UTC|[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)+)$/

/**
 * Cheap structural check: never call Intl during startup. The timezone always
 * comes from the offline city list, the browser or an app backup, so a quick
 * `Area/City` shape check is enough and keeps the first paint fast.
 */
export function isTimezone(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const timezone = value.trim()
  return timezone.length <= 64 && TIMEZONE_PATTERN.test(timezone)
}

function normalizeReminders(raw: unknown): AcademicsReminderSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<AcademicsReminderSettings>
  const days = Array.isArray(input.dailyDays)
    ? [...new Set(input.dailyDays.filter((day): day is number => Number.isInteger(day) && day >= 0 && day <= 6))]
    : []
  const time =
    typeof input.dailyTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(input.dailyTime)
      ? input.dailyTime
      : DEFAULT_ACADEMICS_REMINDERS.dailyTime
  const until =
    typeof input.classUntil === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.classUntil)
      ? input.classUntil
      : null
  return {
    dailyTime: time,
    dailyDays: days.length > 0 ? days.sort((a, b) => a - b) : [...DEFAULT_ACADEMICS_REMINDERS.dailyDays],
    classMinutes: [0, 5, 10, 15, 30].includes(Number(input.classMinutes))
      ? Number(input.classMinutes)
      : DEFAULT_ACADEMICS_REMINDERS.classMinutes,
    classUntil: until,
    sequence: clampInt(input.sequence, 0, 0, 1_000_000)
  }
}

function normalizeAdjustments(raw: unknown): PrayerAdjustments {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<PrayerAdjustments>
  return {
    fajr: clampInt(input.fajr, 0, -15, 15),
    dhuhr: clampInt(input.dhuhr, 0, -15, 15),
    asr: clampInt(input.asr, 0, -15, 15),
    maghrib: clampInt(input.maghrib, 0, -15, 15),
    isha: clampInt(input.isha, 0, -15, 15)
  }
}

/** Never trust imported JSON — normalize every field. */
export function normalizeNamazSettings(raw: unknown): NamazSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<NamazSettings>
  const locationMode =
    input.locationMode === 'manual' || input.locationMode === 'geolocation' || input.locationMode === 'city'
      ? input.locationMode
      : DEFAULT_NAMAZ_SETTINGS.locationMode
  const city = findCity(String(input.cityId ?? '')) ?? defaultCity
  const method = METHOD_KEYS.includes(input.method as CalculationMethodKey)
    ? (input.method as CalculationMethodKey)
    : DEFAULT_NAMAZ_SETTINGS.method

  return {
    locationMode,
    cityId: city.id,
    locationLabel:
      typeof input.locationLabel === 'string' && input.locationLabel.trim()
        ? input.locationLabel.trim().slice(0, 80)
        : `${city.name}, ${city.state}`,
    latitude: clampNumber(input.latitude, city.latitude, -90, 90),
    longitude: clampNumber(input.longitude, city.longitude, -180, 180),
    timezone: isTimezone(input.timezone) ? (input.timezone as string) : defaultCity.timezone,
    method,
    madhab: input.madhab === 'shafi' ? 'shafi' : 'hanafi',
    adjustments: normalizeAdjustments(input.adjustments),
    timeFormat: input.timeFormat === '24h' ? '24h' : '12h',
    showExtras: asBoolean(input.showExtras, DEFAULT_NAMAZ_SETTINGS.showExtras),
    autoPauseFocus: asBoolean(input.autoPauseFocus, DEFAULT_NAMAZ_SETTINGS.autoPauseFocus),
    includeInSummary: asBoolean(input.includeInSummary, DEFAULT_NAMAZ_SETTINGS.includeInSummary),
    icsReminderMinutes: clampInt(input.icsReminderMinutes, 10, 0, 120)
  }
}

export function normalizeSettings(raw: unknown): Settings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>
  const categories = Array.isArray(input.categories)
    ? input.categories
        .filter((category): category is string => typeof category === 'string')
        .map((category) => category.trim())
        .filter(Boolean)
    : []
  const unique = [...new Set(categories)].slice(0, 30)

  const rawAcademics = (input.academics && typeof input.academics === 'object' ? input.academics : {}) as Partial<AcademicsSettings>
  const gradeScale = Array.isArray(rawAcademics.gradeScale)
    ? rawAcademics.gradeScale
        .filter((g): g is { grade: string; point: number } =>
          typeof g === 'object' && g != null && typeof g.grade === 'string' && typeof g.point === 'number'
        )
        .slice(0, 30)
    : []

  return {
    focusMinutes: clampInt(input.focusMinutes, DEFAULT_SETTINGS.focusMinutes, 1, 180),
    shortBreakMinutes: clampInt(input.shortBreakMinutes, DEFAULT_SETTINGS.shortBreakMinutes, 1, 60),
    longBreakMinutes: clampInt(input.longBreakMinutes, DEFAULT_SETTINGS.longBreakMinutes, 1, 120),
    longBreakEvery: clampInt(input.longBreakEvery, DEFAULT_SETTINGS.longBreakEvery, 1, 12),
    sound: asBoolean(input.sound, DEFAULT_SETTINGS.sound),
    vibration: asBoolean(input.vibration, DEFAULT_SETTINGS.vibration),
    weekStartsOn: input.weekStartsOn === 0 ? 0 : 1,
    categories: unique.length > 0 ? unique : DEFAULT_CATEGORIES,
    namaz: normalizeNamazSettings(input.namaz),
    deskView: asBoolean(input.deskView, DEFAULT_SETTINGS.deskView),
    showDeskLabels: asBoolean(input.showDeskLabels, DEFAULT_SETTINGS.showDeskLabels),
    onboardingDone: asBoolean(input.onboardingDone, DEFAULT_SETTINGS.onboardingDone),
    language: input.language === 'hinglish' ? 'hinglish' : DEFAULT_SETTINGS.language,
    theme: normalizeTheme(input.theme),
    amoledBlack: asBoolean(input.amoledBlack, DEFAULT_SETTINGS.amoledBlack),
    reminderLeadMinutes: [0, 5, 10].includes(Number(input.reminderLeadMinutes))
      ? Number(input.reminderLeadMinutes)
      : DEFAULT_SETTINGS.reminderLeadMinutes,
    quietMode: asBoolean(input.quietMode, DEFAULT_SETTINGS.quietMode),
    dataSummarySeenAt:
      typeof input.dataSummarySeenAt === 'string' ? input.dataSummarySeenAt : null,
    academics: {
      defaultAttendanceTarget: clampInt(
        rawAcademics.defaultAttendanceTarget,
        DEFAULT_ACADEMICS_SETTINGS.defaultAttendanceTarget,
        1,
        100
      ),
      showSunday: asBoolean(rawAcademics.showSunday, DEFAULT_ACADEMICS_SETTINGS.showSunday),
      gradeScale: gradeScale.length > 0 ? gradeScale : DEFAULT_ACADEMICS_SETTINGS.gradeScale,
      percentageMultiplier: clampNumber(
        rawAcademics.percentageMultiplier,
        DEFAULT_ACADEMICS_SETTINGS.percentageMultiplier,
        1,
        20
      ),
      reminders: normalizeReminders(rawAcademics.reminders)
    },
    voice: normalizeVoiceSettings(input.voice),
    shareCard: normalizeShareCardSettings(input.shareCard),
    refresh: normalizeRefreshSettings(input.refresh),
    quickAdd: {
      smartParsing: asBoolean(
        (input.quickAdd as { smartParsing?: unknown } | undefined)?.smartParsing,
        DEFAULT_SETTINGS.quickAdd.smartParsing
      )
    },
    shortcuts: {
      enabled: asBoolean(
        (input.shortcuts as { enabled?: unknown } | undefined)?.enabled,
        DEFAULT_SETTINGS.shortcuts.enabled
      )
    },
    swipe: {
      haptics: asBoolean(
        (input.swipe as { haptics?: unknown } | undefined)?.haptics,
        DEFAULT_SETTINGS.swipe.haptics
      )
    },
    lastSeenVersion:
      typeof input.lastSeenVersion === 'string' && input.lastSeenVersion.trim()
        ? input.lastSeenVersion.slice(0, 32)
        : null,
    timeline: normalizeTimelineSettings(input.timeline),
    money: normalizeMoneySettings(input.money),
    insights: normalizeInsightsSettings(input.insights),
    ramadan: normalizeRamadanSettings(input.ramadan),
    celebrations: normalizeCelebrationsSettings(input.celebrations),
    focusGoal: normalizeFocusGoal(input.focusGoal),
    focusGoalHistory: normalizeFocusGoalHistory(input.focusGoalHistory),
    appBadge: asBoolean(input.appBadge, DEFAULT_SETTINGS.appBadge),
    weeklyReview: normalizeWeeklyReviewSettings(input.weeklyReview),
    modules: normalizeModulesSettings(input.modules),
    homeLayout: normalizeHomeLayout(input.homeLayout),
    accentColor:
      input.accentColor === 'crimson' || input.accentColor === 'blue' || input.accentColor === 'green' || input.accentColor === 'violet' || input.accentColor === 'amber'
        ? input.accentColor
        : 'blue',
    fontSize:
      input.fontSize === 'large' || input.fontSize === 'xlarge' ? input.fontSize : 'normal',
    autoBackupEnabled: asBoolean(input.autoBackupEnabled, false),
    reduceMotion: asBoolean(input.reduceMotion, false),
    displayName: typeof input.displayName === 'string' ? input.displayName.trim().slice(0, 40) : ''
  }
}

function normalizeCelebrationsSettings(raw: unknown): CelebrationsSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<CelebrationsSettings>
  const def = DEFAULT_CELEBRATIONS_SETTINGS
  const flag = (value: unknown): boolean => value === true
  return {
    enabled: asBoolean(input.enabled, def.enabled),
    lastThreeDate: isValidDateKey(input.lastThreeDate) ? input.lastThreeDate : null,
    firstFocus: flag(input.firstFocus),
    firstAllHabits: flag(input.firstAllHabits),
    streak7: flag(input.streak7),
    streak14: flag(input.streak14),
    streak30: flag(input.streak30),
    streak60: flag(input.streak60),
    streak100: flag(input.streak100),
    firstBackup: flag(input.firstBackup),
    syllabus100: flag(input.syllabus100),
    goalMetDate: isValidDateKey(input.goalMetDate) ? input.goalMetDate : null
  }
}

function normalizeWeeklyReviewSettings(raw: unknown): WeeklyReviewSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<WeeklyReviewSettings>
  const day = Number(input.day)
  return {
    enabled: input.enabled !== false,
    day: Number.isInteger(day) && day >= 0 && day <= 6 ? day : DEFAULT_WEEKLY_REVIEW.day,
    time:
      typeof input.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)
        ? input.time
        : DEFAULT_WEEKLY_REVIEW.time,
    includePrayer: input.includePrayer === true
  }
}

function normalizeWeekdays(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [...DEFAULT_FOCUS_GOAL.weekdays]
  const days = [...new Set(raw.filter((d) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6))].sort(
    (a, b) => (a as number) - (b as number)
  ) as number[]
  return days.length > 0 ? days : [...DEFAULT_FOCUS_GOAL.weekdays]
}

function normalizeFocusGoal(raw: unknown): FocusGoalSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<FocusGoalSettings>
  return {
    enabled: input.enabled === true,
    minutes: clampInt(input.minutes, DEFAULT_FOCUS_GOAL.minutes, 1, 1440),
    weekdays: normalizeWeekdays(input.weekdays)
  }
}

function normalizeFocusGoalHistory(raw: unknown): FocusGoalEntry[] {
  if (!Array.isArray(raw)) return []
  const out: FocusGoalEntry[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const e = entry as Partial<FocusGoalEntry>
    if (!isValidDateKey(e.from)) continue
    out.push({
      from: e.from,
      minutes: clampInt(e.minutes, DEFAULT_FOCUS_GOAL.minutes, 1, 1440),
      weekdays: normalizeWeekdays(e.weekdays),
      enabled: e.enabled === true
    })
  }
  return out.sort((a, b) => a.from.localeCompare(b.from)).slice(-366)
}

function normalizeRamadanSettings(raw: unknown): RamadanSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<RamadanSettings>
  const def = DEFAULT_RAMADAN_SETTINGS
  const mode = input.mode === 'on' || input.mode === 'off' || input.mode === 'auto' ? input.mode : def.mode
  const targetMode = input.quranTargetMode === 'pages' ? 'pages' : 'days'
  return {
    mode,
    sehriMarginMin: clampInt(input.sehriMarginMin, def.sehriMarginMin, 0, 60),
    iftarAdjustMin: clampInt(input.iftarAdjustMin, def.iftarAdjustMin, -30, 30),
    quranTotalPages: clampInt(input.quranTotalPages, def.quranTotalPages, 1, 1000),
    quranTargetMode: targetMode,
    quranTargetDays: clampInt(input.quranTargetDays, def.quranTargetDays, 1, 60),
    quranPagesPerDay: clampInt(input.quranPagesPerDay, def.quranPagesPerDay, 1, 100),
    icsSehriAlarmMin: clampInt(input.icsSehriAlarmMin, def.icsSehriAlarmMin, 0, 120),
    icsIftarAlarmMin: clampInt(input.icsIftarAlarmMin, def.icsIftarAlarmMin, 0, 120),
    taraweehInIcs: asBoolean(input.taraweehInIcs, def.taraweehInIcs),
    pauseAtSehriIftar: asBoolean(input.pauseAtSehriIftar, def.pauseAtSehriIftar),
    weeklyIncludeRamadan: asBoolean(input.weeklyIncludeRamadan, def.weeklyIncludeRamadan),
    shareIncludeRamadan: asBoolean(input.shareIncludeRamadan, def.shareIncludeRamadan),
    qazaCount: clampInt(input.qazaCount, def.qazaCount, 0, 100000),
    manualStart: isValidDateKey(input.manualStart) ? input.manualStart : null,
    autoPromptDismissedFor:
      typeof input.autoPromptDismissedFor === 'string' && /^\d{3,4}$/.test(input.autoPromptDismissedFor)
        ? input.autoPromptDismissedFor
        : null
  }
}

function normalizeMoneySettings(raw: unknown): MoneySettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<MoneySettings>
  const currency =
    typeof input.currency === 'string' && /^[A-Z]{3}$/.test(input.currency.toUpperCase())
      ? input.currency.toUpperCase()
      : DEFAULT_MONEY_SETTINGS.currency
  return {
    currency,
    monthlyBudgetPaise:
      input.monthlyBudgetPaise == null
        ? null
        : clampInt(input.monthlyBudgetPaise, 0, 0, 1_000_000_000_000),
    hideAmounts: asBoolean(input.hideAmounts, DEFAULT_MONEY_SETTINGS.hideAmounts),
    lastCategoryId: input.lastCategoryId == null ? null : Number(input.lastCategoryId)
  }
}

function normalizeInsightsSettings(raw: unknown): InsightsSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<InsightsSettings>
  return {
    includeNamaz: asBoolean(input.includeNamaz, DEFAULT_INSIGHTS_SETTINGS.includeNamaz)
  }
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

function normalizeTimelineSettings(raw: unknown): TimelineSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<TimelineSettings>
  const def = DEFAULT_SETTINGS.timeline
  const dayStart = typeof input.dayStart === 'string' && TIME_PATTERN.test(input.dayStart) ? input.dayStart : def.dayStart
  let dayEnd = typeof input.dayEnd === 'string' && TIME_PATTERN.test(input.dayEnd) ? input.dayEnd : def.dayEnd
  // End must be after start; otherwise fall back.
  if (dayEnd <= dayStart) dayEnd = def.dayEnd
  return {
    dayStart,
    dayEnd,
    snapMinutes: [5, 10, 15, 30].includes(Number(input.snapMinutes)) ? Number(input.snapMinutes) : def.snapMinutes,
    defaultBlockMinutes: clampInt(input.defaultBlockMinutes, def.defaultBlockMinutes, 5, 240),
    showHijri: asBoolean(input.showHijri, def.showHijri)
  }
}

const AMBIENT_IDS: AmbientId[] = ['rain', 'brown', 'white', 'pink', 'fan', 'wind']

function normalizeRefreshSettings(raw: unknown): RefreshSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<RefreshSettings>
  const defaultAmbient = DEFAULT_REFRESH_SETTINGS.ambient
  const ambient = (input.ambient && typeof input.ambient === 'object' ? input.ambient : {}) as Partial<RefreshSettings['ambient']>
  const mixInput = (ambient.mix && typeof ambient.mix === 'object' ? ambient.mix : {}) as Partial<Record<AmbientId, number>>
  const mix = AMBIENT_IDS.reduce(
    (acc, id) => {
      acc[id] = clampInt(mixInput[id], defaultAmbient.mix[id], 0, 100)
      return acc
    },
    {} as Record<AmbientId, number>
  )
  const active = Array.isArray(ambient.active)
    ? [...new Set(ambient.active.filter((id): id is AmbientId => AMBIENT_IDS.includes(id as AmbientId)))].slice(0, 3)
    : []
  const sleepMinutes = [0, 15, 30, 60].includes(Number(ambient.sleepMinutes))
    ? (Number(ambient.sleepMinutes) as 0 | 15 | 30 | 60)
    : defaultAmbient.sleepMinutes

  const metroInput = (input.metronome && typeof input.metronome === 'object' ? input.metronome : {}) as Partial<RefreshSettings['metronome']>
  const defaultMetro = DEFAULT_REFRESH_SETTINGS.metronome
  const presets: MetronomePreset[] = Array.isArray(metroInput.presets)
    ? metroInput.presets
        .filter((p): p is MetronomePreset => typeof p === 'object' && p != null && typeof p.name === 'string')
        .map((p) => ({
          name: p.name.slice(0, 40),
          bpm: clampInt(p.bpm, defaultMetro.bpm, 30, 300),
          beatsPerBar: clampInt(p.beatsPerBar, defaultMetro.beatsPerBar, 1, 12)
        }))
        .slice(0, 5)
    : []

  return {
    ambient: {
      mix,
      active,
      master: clampInt(ambient.master, defaultAmbient.master, 0, 100),
      sleepMinutes,
      autoplayOnFocus: asBoolean(ambient.autoplayOnFocus, defaultAmbient.autoplayOnFocus),
      stopAtBreak: asBoolean(ambient.stopAtBreak, defaultAmbient.stopAtBreak)
    },
    metronome: {
      bpm: clampInt(metroInput.bpm, defaultMetro.bpm, 30, 300),
      beatsPerBar: clampInt(metroInput.beatsPerBar, defaultMetro.beatsPerBar, 1, 12),
      subdivision: metroInput.subdivision === 'eighth' ? 'eighth' : 'quarter',
      accent: asBoolean(metroInput.accent, defaultMetro.accent),
      sound: metroInput.sound === 'wood' ? 'wood' : 'click',
      volume: clampInt(metroInput.volume, defaultMetro.volume, 0, 100),
      vibration: asBoolean(metroInput.vibration, defaultMetro.vibration),
      presets
    },
    showBreakSuggestions: asBoolean(input.showBreakSuggestions, DEFAULT_REFRESH_SETTINGS.showBreakSuggestions)
  }
}

function normalizeVoiceSettings(raw: unknown): VoiceSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<VoiceSettings>
  return {
    enabled: asBoolean(input.enabled, DEFAULT_VOICE_SETTINGS.enabled),
    lang: input.lang === 'hi-IN' ? 'hi-IN' : DEFAULT_VOICE_SETTINGS.lang
  }
}

function normalizeShareCardSettings(raw: unknown): ShareCardSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<ShareCardSettings>
  return {
    showNamaz: asBoolean(input.showNamaz, DEFAULT_SHARE_CARD_SETTINGS.showNamaz),
    guitarMinutes: asBoolean(input.guitarMinutes, DEFAULT_SHARE_CARD_SETTINGS.guitarMinutes),
    showTaskTitles: asBoolean(input.showTaskTitles, DEFAULT_SHARE_CARD_SETTINGS.showTaskTitles),
    cardTheme: input.cardTheme === 'dark' ? 'dark' : DEFAULT_SHARE_CARD_SETTINGS.cardTheme
  }
}

export function parseSettings(value: string | null | undefined): Settings {
  if (!value) return DEFAULT_SETTINGS
  try {
    return normalizeSettings(JSON.parse(value))
  } catch {
    return DEFAULT_SETTINGS
  }
}
