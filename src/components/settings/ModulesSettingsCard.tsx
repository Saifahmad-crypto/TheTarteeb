import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { db } from '../../db/db'
import { useSettings } from '../../hooks/useSettings'
import { isDemoMode } from '../../lib/demo'
import { cn } from '../../lib/cn'
import { Card, SectionLabel } from '../ui/Card'
import { Button } from '../ui/Button'
import type { HomeLayoutSettings, ModulesSettings } from '../../types'
import {
  MODULE_LIST,
  PRESET_DESCRIPTION_KEYS,
  PRESET_IDS,
  PRESET_LABEL_KEYS,
  enabledForPreset,
  isModuleOn,
  moduleDependencies,
  snoozeUntil,
  toggleModule,
  usageHintCandidates,
  type OptionalModuleId,
  type PresetId
} from '../../modules/registry'

/** First Settings section (Phase 18a): optional-module switches and presets. */
export function ModulesSettingsCard() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const modules = settings.modules
  const [undoModules, setUndoModules] = useState<ModulesSettings | null>(null)
  const [pendingToggle, setPendingToggle] = useState<{ id: OptionalModuleId; on: boolean } | null>(null)
  const [pendingPreset, setPendingPreset] = useState<PresetId | null>(null)

  const subjects = useLiveQuery(() => db.subjects.count(), []) ?? 0
  const assessments = useLiveQuery(() => db.assessments.count(), []) ?? 0
  const exams = useLiveQuery(() => db.exams.count(), []) ?? 0
  const namazLogs = useLiveQuery(() => db.namazLogs.count(), []) ?? 0
  const ramadanDays = useLiveQuery(() => db.ramadanDays.count(), []) ?? 0
  const moneyEntries = useLiveQuery(() => db.moneyEntries.count(), []) ?? 0
  const guitarItems = useLiveQuery(() => db.guitarItems.count(), []) ?? 0
  const guitarCourses = useLiveQuery(() => db.guitarCourses.count(), []) ?? 0
  const notes = useLiveQuery(() => db.notes.count(), []) ?? 0
  const accounts = useLiveQuery(() => db.accounts.count(), []) ?? 0
  const weeklyReviews = useLiveQuery(() => db.weeklyReviews.count(), []) ?? 0
  const eveningReviews = useLiveQuery(() => db.eveningReviews.count(), []) ?? 0

  const counts: Partial<Record<OptionalModuleId, number>> = {
    academics: subjects + assessments + exams,
    namaz: namazLogs,
    ramadan: ramadanDays,
    money: moneyEntries,
    guitar: guitarItems + guitarCourses,
    notes,
    accounts,
    reviews: weeklyReviews + eveningReviews
  }

  const enabledMap = Object.fromEntries(
    MODULE_LIST.map((definition) => [definition.id, isModuleOn(modules, definition.id)])
  ) as Record<OptionalModuleId, boolean>

  async function apply(next: ModulesSettings) {
    setUndoModules(modules)
    await updateSettings({ modules: next })
  }

  function requestToggle(id: OptionalModuleId, on: boolean) {
    if (!on && id === 'namaz' && isModuleOn(modules, 'ramadan')) {
      setPendingToggle({ id, on })
      return
    }
    if (on && id === 'ramadan' && !isModuleOn(modules, 'namaz')) {
      setPendingToggle({ id, on })
      return
    }
    void apply({ ...modules, enabled: toggleModule(enabledMap, id, on).enabled })
  }

  async function confirmToggle() {
    if (!pendingToggle) return
    const { id, on } = pendingToggle
    setPendingToggle(null)
    await apply({ ...modules, enabled: toggleModule(enabledMap, id, on).enabled })
  }

  function presetChanges(preset: PresetId) {
    const target = enabledForPreset(preset)
    const hidden = MODULE_LIST.filter((m) => enabledMap[m.id] && !target[m.id]).map((m) =>
      t(m.labelKey)
    )
    const shown = MODULE_LIST.filter((m) => !enabledMap[m.id] && target[m.id]).map((m) =>
      t(m.labelKey)
    )
    return { hidden, shown }
  }

  const [undoHomeLayout, setUndoHomeLayout] = useState<HomeLayoutSettings | null>(null)
  const [undoDeskView, setUndoDeskView] = useState<boolean | null>(null)

  async function applyPreset(preset: PresetId) {
    setPendingPreset(null)
    if (preset === 'paper') {
      setUndoHomeLayout(settings.homeLayout)
      setUndoDeskView(settings.deskView)
      setUndoModules(modules)
      await updateSettings({
        modules: { ...modules, enabled: enabledForPreset(preset) },
        homeLayout: {
          ...settings.homeLayout,
          hidden: ['deadlines', 'habits', 'namaz']
        },
        deskView: false
      })
      return
    }
    await apply({ ...modules, enabled: enabledForPreset(preset) })
  }

  const hintCandidate = isDemoMode() ? null : usageHintCandidates(modules)[0] ?? null

  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>{t('modules.settings.title')}</SectionLabel>
        <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('modules.title')}</h2>
        <p className="mt-2 text-xs leading-relaxed text-muted">{t('modules.settings.desc')}</p>
      </div>

      <div className="mt-4 px-4 pb-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('modules.title')}>
          {PRESET_IDS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setPendingPreset(preset)}
              className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line px-3 label-text font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent-text"
            >
              {t(PRESET_LABEL_KEYS[preset])}
              <span className="text-muted">· {t(PRESET_DESCRIPTION_KEYS[preset])}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 label-text leading-relaxed text-muted">{t('modules.settings.hint')}</p>
      </div>

      {hintCandidate && (
        <div
          className="mx-4 mt-2 flex flex-wrap items-center gap-2 rounded-[2px] border border-line bg-surface-2/50 px-3.5 py-3"
          role="status"
        >
          <p className="min-w-0 flex-1 text-xs leading-relaxed text-ink">
            {t('modules.usage', { module: t(MODULE_LIST.find((m) => m.id === hintCandidate)!.labelKey) })}
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0"
            onClick={() =>
              void apply({
                ...modules,
                enabled: toggleModule(enabledMap, hintCandidate, false).enabled
              })
            }
          >
            {t('modules.settings.usageDismiss')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0"
            onClick={() =>
              void updateSettings({
                modules: {
                  ...modules,
                  hintDismissedUntil: {
                    ...modules.hintDismissedUntil,
                    [hintCandidate]: snoozeUntil()
                  }
                }
              })
            }
          >
            {t('modules.settings.usageKeep')}
          </Button>
        </div>
      )}

      <ul className="mt-2 divide-y divide-line px-4 pb-4">
        {MODULE_LIST.map((definition) => {
          const on = isModuleOn(modules, definition.id)
          const count = counts[definition.id]
          const Icon = definition.icon
          return (
            <li key={definition.id} className="flex min-h-[44px] items-center gap-3 py-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-muted">
                <Icon size={17} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-ink">{t(definition.labelKey)}</span>
                <span className="mt-0.5 block label-text leading-relaxed text-muted">
                  {t(definition.descriptionKey)}
                </span>
                {count != null && count > 0 && (
                  <span className="mt-0.5 block label-text leading-relaxed text-muted">
                    {t(count === 1 ? 'modules.settings.countOne' : 'modules.settings.countMany', { count })}
                  </span>
                )}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={t(definition.labelKey)}
                onClick={() => requestToggle(definition.id, !on)}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring',
                  on ? 'bg-accent' : 'bg-line'
                )}
              >
                <span
                  className={cn(
                    'block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform',
                    on ? 'translate-x-[24px]' : 'translate-x-0.5'
                  )}
                />
              </button>
            </li>
          )
        })}
      </ul>

      {undoModules && (
        <div className="mx-4 mb-4 flex items-center justify-between gap-3 rounded-[2px] border border-line bg-surface-2/50 px-3.5 py-3" role="status">
          <p className="label-text leading-relaxed text-muted">{t('modules.settings.applied')}</p>
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0"
            onClick={() => {
              const previous = undoModules
              const previousLayout = undoHomeLayout
              const previousDeskView = undoDeskView
              setUndoModules(null)
              setUndoHomeLayout(null)
              setUndoDeskView(null)
              void updateSettings({
                modules: previous,
                ...(previousLayout ? { homeLayout: previousLayout } : {}),
                ...(previousDeskView != null ? { deskView: previousDeskView } : {})
              })
            }}
          >
            {t('modules.settings.undoAction')}
          </Button>
        </div>
      )}

      {pendingToggle &&
        createPortal(
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={
            pendingToggle.id === 'namaz'
              ? t('modules.dependency.namazOffTitle')
              : t('modules.turnOn', { module: t(MODULE_LIST.find((m) => m.id === 'ramadan')!.labelKey) })
          }
        >
          <button
            type="button"
            aria-label={t('modules.settings.presetCancel')}
            className="absolute inset-0 bg-overlay"
            onClick={() => setPendingToggle(null)}
          />
          <div className="ui-chrome relative z-10 w-full max-w-md rounded-t-[8px] border border-line bg-surface px-5 py-5 pb-[calc(env(safe-area-inset-bottom)+20px)] shadow-paper sm:rounded-[6px]">
            <h2 className="font-display text-xl leading-tight">
              {pendingToggle.id === 'namaz'
                ? t('modules.dependency.namazOffTitle')
                : t('modules.ask.title', { module: t(MODULE_LIST.find((m) => m.id === 'ramadan')!.labelKey) })}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {pendingToggle.id === 'namaz'
                ? t('modules.dependency.namazOffBody')
                : t('modules.dependency.ramadanOnNote')}
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                className="focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[2px] bg-accent px-4 text-sm font-medium text-on-accent transition-opacity hover:opacity-90"
                onClick={() => void confirmToggle()}
              >
                {pendingToggle.on ? t('modules.ask.turnOn') : t('modules.settings.confirmOff')}
              </button>
              <button
                type="button"
                className="focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[2px] border border-line px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-2"
                onClick={() => setPendingToggle(null)}
              >
                {moduleDependencies(pendingToggle.id).length > 0
                  ? t('modules.notNow')
                  : t('modules.settings.presetCancel')}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {pendingPreset && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={t('modules.settings.presetTitle', { preset: t(PRESET_LABEL_KEYS[pendingPreset]) })}
        >
          <button
            type="button"
            aria-label={t('modules.settings.presetCancel')}
            className="absolute inset-0 bg-overlay"
            onClick={() => setPendingPreset(null)}
          />
          <div className="ui-chrome relative z-10 w-full max-w-md rounded-t-[8px] border border-line bg-surface px-5 py-5 pb-[calc(env(safe-area-inset-bottom)+20px)] shadow-paper sm:rounded-[6px]">
            <h2 className="font-display text-xl leading-tight">
              {t('modules.settings.presetTitle', { preset: t(PRESET_LABEL_KEYS[pendingPreset]) })}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {t(PRESET_DESCRIPTION_KEYS[pendingPreset])}
            </p>
            {presetChanges(pendingPreset).hidden.length > 0 && (
              <p className="mt-2 text-sm leading-relaxed text-ink">
                {t('modules.settings.presetHide', { list: presetChanges(pendingPreset).hidden.join(', ') })}
              </p>
            )}
            {presetChanges(pendingPreset).shown.length > 0 && (
              <p className="mt-2 text-sm leading-relaxed text-ink">
                {t('modules.settings.presetShow', { list: presetChanges(pendingPreset).shown.join(', ') })}
              </p>
            )}
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                className="focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[2px] bg-accent px-4 text-sm font-medium text-on-accent transition-opacity hover:opacity-90"
                onClick={() => void applyPreset(pendingPreset)}
              >
                {t('modules.settings.presetApply')}
              </button>
              <button
                type="button"
                className="focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[2px] border border-line px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-2"
                onClick={() => setPendingPreset(null)}
              >
                {t('modules.settings.presetCancel')}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </Card>
  )
}
