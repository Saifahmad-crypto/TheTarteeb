import { describe, expect, it } from 'vitest'
import { PAGES } from '../lib/routes'
import { DEFAULT_SETTINGS, normalizeSettings } from '../lib/settings'
import {
  CORE_PAGES,
  HINT_DISMISS_DAYS,
  MODULE_LIST,
  OPTIONAL_MODULE_IDS,
  USAGE_HINT_DAYS,
  allModulesEnabled,
  enabledForPreset,
  isCorePage,
  isModuleOn,
  minimalModules,
  moduleDependencies,
  moduleForPage,
  modulesDependingOn,
  normalizeModulesSettings,
  routeGroupForPage,
  reviewSegments,
  snoozeUntil,
  stampUsage,
  toggleModule,
  usageHintCandidates
} from './registry'

const DAY = 24 * 60 * 60 * 1000

describe('module registry routes', () => {
  it('assigns every route to core or exactly one module', () => {
    const seen = new Map<string, string>()
    for (const page of CORE_PAGES) {
      expect(seen.has(page), `${page} declared twice`).toBe(false)
      seen.set(page, 'core')
    }
    for (const module of MODULE_LIST) {
      for (const page of module.routes) {
        expect(seen.has(page), `${page} declared twice`).toBe(false)
        seen.set(page, module.id)
      }
    }
    for (const page of PAGES) {
      expect(seen.has(page), `${page} is not declared in the registry`).toBe(true)
    }
  })

  it('maps optional pages to their module and leaves core pages alone', () => {
    expect(moduleForPage('academics')).toBe('academics')
    expect(moduleForPage('ramadanHistory')).toBe('ramadan')
    expect(moduleForPage('weeklyReview')).toBe('reviews')
    expect(moduleForPage('home')).toBeNull()
    expect(isCorePage('focus')).toBe(true)
    expect(isCorePage('money')).toBe(false)
  })

  it('declares a dependency chain for ramadan', () => {
    expect(moduleDependencies('ramadan')).toEqual(['namaz'])
    expect(modulesDependingOn('namaz')).toContain('ramadan')
  })
})

describe('navigation groups (18b)', () => {
  it('maps every router page to exactly one group', () => {
    for (const page of PAGES) {
      expect(routeGroupForPage(page), `${page} has no nav group`).toBeTruthy()
    }
    expect(routeGroupForPage('notes')).toBe('apps')
    expect(routeGroupForPage('projects')).toBe('plan')
    expect(routeGroupForPage('deadlines')).toBe('plan')
    expect(routeGroupForPage('habit')).toBe('home')
    expect(routeGroupForPage('eveningReview')).toBe('review')
  })

  it('gates review segments by module', () => {
    const all = reviewSegments({ enabled: {} }).map((s) => s.id)
    expect(all).toEqual(['week', 'done', 'insights', 'consistency', 'weeklyReview', 'eveningReview'])
    const minimal = reviewSegments({ enabled: { insights: false, reviews: false } }).map((s) => s.id)
    expect(minimal).toEqual(['week', 'done'])
  })
})

describe('module switches', () => {
  it('treats missing settings as all modules on', () => {
    expect(isModuleOn(undefined, 'money')).toBe(true)
    expect(isModuleOn({}, 'money')).toBe(true)
    expect(isModuleOn({ enabled: {} }, 'money')).toBe(true)
    expect(isModuleOn({ enabled: { money: false } }, 'money')).toBe(false)
  })

  it('honours explicit false values and keeps unknown values on', () => {
    const modules = normalizeModulesSettings({ enabled: { money: false } })
    expect(modules.enabled.money).toBe(false)
    expect(modules.enabled.notes).toBe(true)
  })

  it('forces ramadan off when namaz is off', () => {
    const modules = normalizeModulesSettings({
      enabled: { namaz: false, ramadan: true }
    })
    expect(modules.enabled.namaz).toBe(false)
    expect(modules.enabled.ramadan).toBe(false)
  })

  it('switches dependants off with the dependency, and dependencies on', () => {
    const off = toggleModule(allModulesEnabled(), 'namaz', false)
    expect(off.enabled.ramadan).toBe(false)
    expect(off.autoDisabled).toEqual(['ramadan'])

    const base = { ...allModulesEnabled(), namaz: false, ramadan: false }
    const on = toggleModule(base, 'ramadan', true)
    expect(on.enabled.namaz).toBe(true)
    expect(on.enabled.ramadan).toBe(true)
    expect(on.autoEnabled).toEqual(['namaz'])
  })

  it('builds the three presets', () => {
    expect(Object.values(enabledForPreset('minimal')).every((value) => value === false)).toBe(true)
    const student = enabledForPreset('student')
    expect(student.academics && student.notes && student.reviews).toBe(true)
    expect(student.money).toBe(false)
    expect(Object.values(enabledForPreset('everything')).every(Boolean)).toBe(true)
    expect(Object.values(minimalModules()).every((value) => value === false)).toBe(true)
  })
})

describe('settings defaults for new and existing users', () => {
  it('gives existing settings without modules every module on', () => {
    const settings = normalizeSettings({ onboardingDone: true })
    expect(settings.modules.enabled).toEqual(allModulesEnabled())
    expect(settings.modules.onboardingChoiceDone).toBe(false)
  })

  it('keeps DEFAULT_SETTINGS all on so imports never hide anything', () => {
    expect(DEFAULT_SETTINGS.modules.enabled).toEqual(allModulesEnabled())
  })

  it('normalizes stored choices, usage and snoozes', () => {
    const used = new Date('2026-01-02T10:00:00.000Z').toISOString()
    const modules = normalizeModulesSettings({
      enabled: { academics: false },
      onboardingChoiceDone: true,
      tidyCardSeen: true,
      lastUsed: { academics: used, bogus: used, money: 'nope' },
      hintDismissedUntil: { money: used }
    })
    expect(modules.onboardingChoiceDone).toBe(true)
    expect(modules.tidyCardSeen).toBe(true)
    expect(modules.lastUsed).toEqual({ academics: used })
    expect(modules.hintDismissedUntil).toEqual({ money: used })
  })
})

describe('usage hint', () => {
  const now = new Date('2026-06-01T12:00:00.000Z')

  it('stays quiet without a usage stamp', () => {
    expect(usageHintCandidates({ enabled: allModulesEnabled(), lastUsed: {} }, now)).toEqual([])
  })

  it('fires after 60 quiet days for an enabled module', () => {
    const lastUsed = new Date(now.getTime() - (USAGE_HINT_DAYS + 1) * DAY).toISOString()
    expect(
      usageHintCandidates(
        { enabled: allModulesEnabled(), lastUsed: { money: lastUsed } },
        now
      )
    ).toEqual(['money'])
  })

  it('stays quiet for disabled modules and fresh usage', () => {
    const old = new Date(now.getTime() - (USAGE_HINT_DAYS + 5) * DAY).toISOString()
    const fresh = new Date(now.getTime() - 3 * DAY).toISOString()
    expect(
      usageHintCandidates(
        { enabled: { ...allModulesEnabled(), money: false }, lastUsed: { money: old } },
        now
      )
    ).toEqual([])
    expect(
      usageHintCandidates(
        { enabled: allModulesEnabled(), lastUsed: { money: fresh } },
        now
      )
    ).toEqual([])
  })

  it('snoozes for 90 days, then can fire again', () => {
    const old = new Date(now.getTime() - (USAGE_HINT_DAYS + 5) * DAY).toISOString()
    const snoozed = snoozeUntil(now)
    expect(
      usageHintCandidates(
        {
          enabled: allModulesEnabled(),
          lastUsed: { money: old },
          hintDismissedUntil: { money: snoozed }
        },
        now
      )
    ).toEqual([])
    const later = new Date(now.getTime() + (HINT_DISMISS_DAYS + 1) * DAY)
    expect(
      usageHintCandidates(
        {
          enabled: allModulesEnabled(),
          lastUsed: { money: old },
          hintDismissedUntil: { money: snoozed }
        },
        later
      )
    ).toEqual(['money'])
  })

  it('stamps usage without dropping other modules', () => {
    const before = { academics: '2026-01-01T00:00:00.000Z' }
    const after = stampUsage(before, 'money', now)
    expect(after.academics).toBe(before.academics)
    expect(after.money).toBe(now.toISOString())
    expect(OPTIONAL_MODULE_IDS).toContain('money')
  })
})
