import { db } from '../../db/db'
import { DEFAULT_SETTINGS, SETTINGS_KEY } from '../../lib/settings'
import { appVersion } from '../../lib/version'
import { isDemoMode, readDemoSettingsCopy, browserLanguage, storageKey } from '../../lib/demo'
import { addDays, isoToDateKey } from '../../lib/dates'
import en from '../../i18n/locales/en.json'
import hinglish from '../../i18n/locales/hinglish.json'
import { buildDemoDataset, type DemoLocale } from './buildDemoDataset'
import { CITIES } from '../namaz/cities'

/**
 * Demo seeding (lazy chunk — never in the initial bundle).
 * Writes only to the demo Dexie database (db.ts picks the name in demo
 * mode), so the real database is never touched.
 */

export const DEMO_SEEDED_KEY = 'demoSeeded.v1'

function demoLocale(): DemoLocale {
  const copy = readDemoSettingsCopy()
  return copy?.language ?? browserLanguage()
}

export async function ensureDemoSeeded(now: Date = new Date()): Promise<void> {
  if (!isDemoMode()) return
  const existing = await db.meta.get(DEMO_SEEDED_KEY)
  if (existing) return
  try {
    window.localStorage.setItem(storageKey('tarteeb.onboardingDone'), '1')
  } catch {
    // settings flag still marks onboarding done in demo
  }

  const locale = demoLocale()
  const copy = readDemoSettingsCopy()
  const sample = locale === 'hinglish' ? hinglish.demo.sampleCity : en.demo.sampleCity
  const patna = CITIES.find((c) => c.id === 'patna') ?? CITIES[0]
  const dataset = buildDemoDataset(now, locale)
  const goalFrom = addDays(isoToDateKey(now.toISOString()), -84)
  const allDays = [0, 1, 2, 3, 4, 5, 6]

  const settings = {
    ...DEFAULT_SETTINGS,
    language: copy?.language ?? locale,
    theme: copy?.theme ?? 'system',
    accentColor: copy?.accentColor ?? 'crimson',
    fontSize: copy?.fontSize ?? 'normal',
    onboardingDone: true,
    lastSeenVersion: appVersion(),
    appBadge: false,
    modules: {
      ...DEFAULT_SETTINGS.modules,
      onboardingChoiceDone: true,
      tidyCardSeen: true
    },
    focusGoal: { enabled: true, minutes: 60, weekdays: allDays },
    focusGoalHistory: [{ from: goalFrom, minutes: 60, weekdays: allDays, enabled: true }],
    money: { ...DEFAULT_SETTINGS.money, monthlyBudgetPaise: 500_000, lastCategoryId: 1 },
    namaz: {
      ...DEFAULT_SETTINGS.namaz,
      locationMode: 'city' as const,
      cityId: patna?.id ?? 'patna',
      locationLabel: sample,
      latitude: patna?.latitude ?? 25.5941,
      longitude: patna?.longitude ?? 85.1376,
      timezone: patna?.timezone ?? 'Asia/Kolkata'
    }
  }

  await db.transaction(
    'rw',
    [
      db.items,
      db.subtasks,
      db.recurrences,
      db.habitLogs,
      db.sessions,
      db.semesters,
      db.subjects,
      db.slots,
      db.attendance,
      db.assessments,
      db.semesterResults,
      db.syllabusUnits,
      db.syllabusChapters,
      db.exams,
      db.notes,
      db.weeklyReviews,
      db.eveningReviews,
      db.dailyNotes,
      db.moneyCategories,
      db.moneyEntries,
      db.accounts,
      db.guitarCourses,
      db.guitarModules,
      db.guitarItems,
      db.practiceLogs,
      db.namazLogs,
      db.meta
    ],
    async () => {
      await db.items.bulkAdd(dataset.items)
      await db.subtasks.bulkAdd(dataset.subtasks)
      await db.recurrences.bulkAdd(dataset.recurrences)
      await db.habitLogs.bulkAdd(dataset.habitLogs)
      await db.sessions.bulkAdd(dataset.sessions)
      await db.semesters.bulkAdd(dataset.semesters)
      await db.subjects.bulkAdd(dataset.subjects)
      await db.slots.bulkAdd(dataset.slots)
      await db.attendance.bulkAdd(dataset.attendance)
      await db.assessments.bulkAdd(dataset.assessments)
      await db.semesterResults.bulkAdd(dataset.semesterResults)
      await db.syllabusUnits.bulkAdd(dataset.syllabusUnits)
      await db.syllabusChapters.bulkAdd(dataset.syllabusChapters)
      await db.exams.bulkAdd(dataset.exams)
      await db.notes.bulkAdd(dataset.notes)
      await db.weeklyReviews.bulkAdd(dataset.weeklyReviews)
      await db.eveningReviews.bulkAdd(dataset.eveningReviews)
      await db.dailyNotes.bulkAdd(dataset.dailyNotes)
      await db.moneyCategories.bulkAdd(dataset.moneyCategories)
      await db.moneyEntries.bulkAdd(dataset.moneyEntries)
      await db.accounts.bulkAdd(dataset.accounts)
      await db.guitarCourses.bulkAdd(dataset.guitarCourses)
      await db.guitarModules.bulkAdd(dataset.guitarModules)
      await db.guitarItems.bulkAdd(dataset.guitarItems)
      await db.practiceLogs.bulkAdd(dataset.practiceLogs)
      await db.namazLogs.bulkAdd(dataset.namazLogs)
      await db.meta.bulkPut([
        { key: SETTINGS_KEY, value: JSON.stringify(settings) },
        { key: 'weeklyFocus', value: JSON.stringify(dataset.weeklyFocus) },
        { key: DEMO_SEEDED_KEY, value: now.toISOString() }
      ])
    }
  )
}

/** Wipe the demo database; the next load re-seeds it for the new "today". */
export async function resetDemoDatabase(): Promise<void> {
  await db.delete()
}
