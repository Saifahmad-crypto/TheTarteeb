import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, X } from '@phosphor-icons/react'
import { useSettings } from '../../hooks/useSettings'
import { appendGoalChange } from '../../lib/focusGoal'
import { todayKey } from '../../lib/dates'
import type { FocusGoalSettings } from '../../types'
import { inputClass } from '../ui/Input'
import { Card, SectionLabel } from '../ui/Card'

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)))
}

function NumberField({
  label,
  value,
  min,
  max,
  suffix,
  onChange
}: {
  label: string
  value: number
  min: number
  max: number
  suffix?: string
  onChange: (value: number) => void
}) {
  const [draft, setDraft] = useState(String(value))

  useEffect(() => {
    setDraft(String(value))
  }, [value])

  function commit() {
    const parsed = Number(draft)
    const next = Number.isFinite(parsed) ? clamp(parsed, min, max) : value
    setDraft(String(next))
    if (next !== value) onChange(next)
  }

  const nudge = (direction: -1 | 1) => {
    const next = clamp((Number(draft) || value) + direction, min, max)
    setDraft(String(next))
    if (next !== value) onChange(next)
  }

  return (
    <div className="block">
      <span className="mb-1.5 flex flex-wrap items-center justify-between gap-2 label-text uppercase tracking-label text-label">
        {label}
        {suffix && <span className="normal-case tracking-normal label-text">{suffix}</span>}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label={`${label} -1`}
          onClick={() => nudge(-1)}
          className="focus-ring grid h-10 w-10 shrink-0 place-items-center rounded-xs border border-line text-muted transition-colors hover:text-ink"
        >
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={draft}
          aria-label={suffix ? `${label} ${suffix}` : label}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              event.currentTarget.blur()
            }
          }}
          className={inputClass('h-10 min-w-0 flex-1 tabular-nums')}
        />
        <button
          type="button"
          aria-label={`${label} +1`}
          onClick={() => nudge(1)}
          className="focus-ring grid h-10 w-10 shrink-0 place-items-center rounded-xs border border-line text-muted transition-colors hover:text-ink"
        >
          +
        </button>
      </div>
    </div>
  )
}

function Toggle({
  label,
  description,
  checked,
  onChange
}: {
  label: string
  description: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3">
      <span className="min-w-0">
        <span className="block label-text text-ink">{label}</span>
        <span className="mt-0.5 block label-text text-muted">{description}</span>
      </span>
      <span
        className={
          checked
            ? 'relative h-6 w-11 shrink-0 rounded-full bg-accent transition-colors'
            : 'relative h-6 w-11 shrink-0 rounded-full bg-line transition-colors'
        }
        aria-hidden="true"
      >
        <span
          className={
            checked
              ? 'absolute left-[22px] top-[3px] h-[18px] w-[18px] rounded-full bg-surface shadow-paper transition-all'
              : 'absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-surface shadow-paper transition-all'
          }
        />
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="sr-only"
        aria-label={label}
      />
    </label>
  )
}

function CategoryRow({
  category,
  canDelete,
  onRename,
  onDelete
}: {
  category: string
  canDelete: boolean
  onRename: (next: string) => void
  onDelete: () => void
}) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(category)

  useEffect(() => {
    setDraft(category)
  }, [category])

  function commit() {
    const clean = draft.trim().slice(0, 40)
    if (!clean) {
      setDraft(category)
      return
    }
    setDraft(clean)
    if (clean !== category) onRename(clean)
  }

  return (
    <li className="flex items-center gap-2 px-4 py-2.5">
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            event.currentTarget.blur()
          }
        }}
        maxLength={40}
        aria-label={t('focus.settings.categoryAria', { category })}
        className={inputClass('h-9')}
      />
      <button
        type="button"
        onClick={onDelete}
        disabled={!canDelete}
        aria-label={t('focus.settings.deleteCategory', { category })}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-danger focus-ring disabled:opacity-30"
      >
        <X size={14} />
      </button>
    </li>
  )
}

export function FocusSettings() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const [newCategory, setNewCategory] = useState('')

  function renameCategory(index: number, next: string) {
    const categories = settings.categories.map((category, position) =>
      position === index ? next : category
    )
    void updateSettings({ categories: [...new Set(categories)] })
  }

  function deleteCategory(index: number) {
    void updateSettings({ categories: settings.categories.filter((_, position) => position !== index) })
  }

  function addCategory() {
    const clean = newCategory.trim().slice(0, 40)
    if (!clean) return
    if (!settings.categories.includes(clean)) {
      void updateSettings({ categories: [...settings.categories, clean] })
    }
    setNewCategory('')
  }

  function applyGoal(next: FocusGoalSettings) {
    const history = appendGoalChange(settings.focusGoalHistory, next, todayKey())
    void updateSettings({ focusGoal: next, focusGoalHistory: history })
  }

  const goal = settings.focusGoal
  const goalWeekdays: Array<{ day: number; labelKey: string }> = [
    { day: 1, labelKey: 'academics.weekdaysShort.mo' },
    { day: 2, labelKey: 'academics.weekdaysShort.tu' },
    { day: 3, labelKey: 'academics.weekdaysShort.we' },
    { day: 4, labelKey: 'academics.weekdaysShort.th' },
    { day: 5, labelKey: 'academics.weekdaysShort.fr' },
    { day: 6, labelKey: 'academics.weekdaysShort.sa' },
    { day: 0, labelKey: 'academics.weekdaysShort.su' }
  ]

  return (
    <>
      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('focus.settings.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('focus.settings.heading')}</h2>
        </div>
        <div className="grid grid-cols-2 gap-3 px-4 py-4">
          <NumberField
            label={t('focus.settings.focus')}
            suffix={t('focus.settings.minutes')}
            value={settings.focusMinutes}
            min={1}
            max={180}
            onChange={(value) => void updateSettings({ focusMinutes: value })}
          />
          <NumberField
            label={t('focus.settings.short')}
            suffix={t('focus.settings.minutes')}
            value={settings.shortBreakMinutes}
            min={1}
            max={60}
            onChange={(value) => void updateSettings({ shortBreakMinutes: value })}
          />
          <NumberField
            label={t('focus.settings.long')}
            suffix={t('focus.settings.minutes')}
            value={settings.longBreakMinutes}
            min={1}
            max={120}
            onChange={(value) => void updateSettings({ longBreakMinutes: value })}
          />
          <NumberField
            label={t('focus.settings.every')}
            suffix={t('focus.settings.sessions')}
            value={settings.longBreakEvery}
            min={1}
            max={12}
            onChange={(value) => void updateSettings({ longBreakEvery: value })}
          />
        </div>
        <div className="divide-y divide-line border-t border-line">
          <Toggle
            label={t('focus.settings.sound')}
            description={t('focus.settings.soundHint')}
            checked={settings.sound}
            onChange={(value) => void updateSettings({ sound: value })}
          />
          <Toggle
            label={t('focus.settings.vibration')}
            description={t('focus.settings.vibrationHint')}
            checked={settings.vibration}
            onChange={(value) => void updateSettings({ vibration: value })}
          />
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('focus.settings.goalSection')}</SectionLabel>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('focus.settings.goalHint')}</p>
        </div>
        <div className="divide-y divide-line border-t border-line">
          <Toggle
            label={t('focus.settings.goalSection')}
            description={t('focus.settings.goalHint')}
            checked={goal.enabled}
            onChange={(value) => applyGoal({ ...goal, enabled: value })}
          />
        </div>
        {goal.enabled && (
          <div className="space-y-5 border-t border-line px-4 py-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label={t('focus.settings.goalSection')}>
              {[30, 60, 90, 120].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={goal.minutes === preset}
                  onClick={() => applyGoal({ ...goal, minutes: preset })}
                  className={`focus-ring min-h-[44px] rounded-full border px-3 label-text font-medium transition-colors ${
                    goal.minutes === preset
                      ? 'border-accent bg-accent-soft text-accent-text'
                      : 'border-line text-muted hover:border-accent/50 hover:text-accent-text'
                  }`}
                >
                  {preset} {t('focus.settings.minutes')}
                </button>
              ))}
            </div>
            <NumberField
              label={t('focus.settings.goalCustom')}
              suffix={t('focus.settings.minutes')}
              value={goal.minutes}
              min={1}
              max={1440}
              onChange={(value) => applyGoal({ ...goal, minutes: value })}
            />
            <div>
              <p className="mb-1.5 label-text uppercase tracking-label text-label">
                {t('focus.settings.goalWeekdays')}
              </p>
              <div className="flex flex-wrap gap-2" role="group" aria-label={t('focus.settings.goalWeekdays')}>
                {goalWeekdays.map(({ day, labelKey }) => {
                  const active = goal.weekdays.includes(day)
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        const weekdays = active
                          ? goal.weekdays.filter((d) => d !== day)
                          : [...goal.weekdays, day].sort((a, b) => a - b)
                        if (weekdays.length > 0) applyGoal({ ...goal, weekdays })
                      }}
                      className={`focus-ring min-h-[44px] min-w-[44px] rounded-full border px-2.5 label-text font-medium transition-colors ${
                        active
                          ? 'border-accent bg-accent-soft text-accent-text'
                          : 'border-line text-muted hover:border-accent/50 hover:text-accent-text'
                      }`}
                    >
                      {t(labelKey)}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('focus.settings.categoriesSection')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('focus.settings.categoriesHeading')}</h2>
          <p className="mt-1 label-text text-muted">{t('focus.settings.categoriesHint')}</p>
        </div>
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {settings.categories.map((category, index) => (
            <CategoryRow
              key={`${category}-${index}`}
              category={category}
              canDelete={settings.categories.length > 1}
              onRename={(next) => renameCategory(index, next)}
              onDelete={() => deleteCategory(index)}
            />
          ))}
        </ul>
        <div className="flex items-center gap-2 border-t border-line px-4 py-3">
          <input
            value={newCategory}
            onChange={(event) => setNewCategory(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                addCategory()
              }
            }}
            placeholder={t('focus.settings.newCategory')}
            maxLength={40}
            aria-label={t('focus.settings.newCategoryAria')}
            className={inputClass('h-9')}
          />
          <button
            type="button"
            onClick={addCategory}
            disabled={!newCategory.trim()}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-[2px] border border-accent bg-accent px-3 text-xs font-medium text-on-accent transition-colors hover:bg-accent-hover focus-ring disabled:opacity-40"
          >
            <Plus size={13} weight="bold" /> {t('common.add')}
          </button>
        </div>
      </Card>
    </>
  )
}
