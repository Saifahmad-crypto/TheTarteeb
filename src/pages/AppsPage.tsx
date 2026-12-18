import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import {
  GearSix,
  GraduationCap,
  Info,
  SquaresFour,
  Sparkle,
  Flask,
  ClockCounterClockwise,
  LockSimple
} from '@phosphor-icons/react'
import { db } from '../db/db'
import { useSettings } from '../hooks/useSettings'
import { isDemoMode, startDemo } from '../lib/demo'
import { formatMoney } from '../lib/money'
import { formatShort, todayKey } from '../lib/dates'
import { useNamazDay } from '../features/namaz/useNamazDay'
import { countdownLabel } from '../features/namaz/prayer'
import { useRamadan } from '../features/ramadan/useRamadan'
import { ramadanTimesForDay } from '../lib/ramadanTimes'
import { Card, SectionLabel } from '../components/ui/Card'
import {
  MODULES,
  OPTIONAL_MODULE_IDS,
  enabledForPreset,
  isModuleOn,
  type OptionalModuleId
} from '../modules/registry'
import type { Page } from '../types'

type Navigate = (page: Page, options?: { category?: string }) => void

const TILE_MODULES: OptionalModuleId[] = [
  'academics',
  'namaz',
  'ramadan',
  'money',
  'guitar',
  'notes',
  'accounts'
]

const TILE_PAGES: Partial<Record<OptionalModuleId, Page>> = {
  academics: 'academics',
  namaz: 'namaz',
  ramadan: 'ramadan',
  money: 'money',
  guitar: 'guitar',
  notes: 'notes',
  accounts: 'accounts'
}

function useAcademicsStatus(): string {
  const { t } = useTranslation()
  const today = todayKey()
  const next = useLiveQuery(async () => {
    const weekday = new Date(`${today}T00:00:00`).getDay()
    const semester = (await db.semesters.toArray()).find((s) => s.isCurrent)
    const slots = semester?.id != null
      ? await db.slots.where('semesterId').equals(semester.id).toArray()
      : await db.slots.toArray()
    const now = new Date()
    const nowMinutes = now.getHours() * 60 + now.getMinutes()
    const upcoming = slots
      .filter((slot) => {
        if (slot.weekday !== weekday) return false
        const [h, m] = slot.startTime.split(':').map(Number)
        return h * 60 + m > nowMinutes
      })
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
    return upcoming[0] ?? null
  }, [today])
  if (!next) return t('apps.status.noClassToday')
  return t('apps.status.nextClass', { time: next.startTime })
}

function useNamazStatus(): string {
  const { t } = useTranslation()
  const day = useNamazDay()
  if (!day.next) return t('apps.status.ramadanIdle')
  return t('apps.status.nextPrayer', {
    prayer: day.next.slot.label,
    time: countdownLabel(day.next.inMs)
  })
}

function useRamadanStatus(): string {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const { today, season, active } = useRamadan()
  if (!season) return t('apps.status.ramadanIdle')
  if (active) {
    const start = new Date(`${season.start}T00:00:00`).getTime()
    const dayNumber = Math.max(1, Math.floor((new Date(`${today}T00:00:00`).getTime() - start) / 86_400_000) + 1)
    const iftar = ((): string => {
      try {
        const times = ramadanTimesForDay(today, settings.namaz, settings.ramadan)
        return `${String(times.iftar.getHours()).padStart(2, '0')}:${String(times.iftar.getMinutes()).padStart(2, '0')}`
      } catch {
        return ''
      }
    })()
    return t('apps.status.ramadanDay', { day: dayNumber, time: iftar })
  }
  return t('apps.status.ramadanStarts', { date: formatShort(season.start) })
}

function useMoneyStatus(): string {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const month = todayKey().slice(0, 7)
  const balance = useLiveQuery(async () => {
    const rows = await db.moneyEntries.where('date').startsWith(month).toArray()
    return rows.reduce((sum, entry) => sum + (entry.type === 'income' ? entry.amountPaise : -entry.amountPaise), 0)
  }, [month])
  return t('apps.status.moneyBalance', {
    amount: formatMoney(balance ?? 0, settings.money.currency)
  })
}

function useGuitarStatus(): string {
  const { t } = useTranslation()
  const current = useLiveQuery(async () => {
    const courses = await db.guitarCourses.toArray()
    for (const course of courses.filter((c) => !c.archived)) {
      if (course.currentItemId != null) {
        const item = await db.guitarItems.get(course.currentItemId)
        if (item) return item.title
      }
    }
    return null
  }, [])
  return current ? t('apps.status.guitarStep', { title: current }) : t('apps.status.guitarIdle')
}

function useCountStatus(table: 'notes' | 'accounts'): string {
  const { t } = useTranslation()
  const count = useLiveQuery(() => db[table].count(), [table]) ?? 0
  return table === 'notes'
    ? t('apps.status.notesCount', { count })
    : t('apps.status.accountsCount', { count })
}

function AcademicsTileStatus() {
  return <TileStatusLine text={useAcademicsStatus()} />
}
function NamazTileStatus() {
  return <TileStatusLine text={useNamazStatus()} />
}
function RamadanTileStatus() {
  return <TileStatusLine text={useRamadanStatus()} />
}
function MoneyTileStatus() {
  return <TileStatusLine text={useMoneyStatus()} />
}
function GuitarTileStatus() {
  return <TileStatusLine text={useGuitarStatus()} />
}
function NotesTileStatus() {
  return <TileStatusLine text={useCountStatus('notes')} />
}
function AccountsTileStatus() {
  return <TileStatusLine text={useCountStatus('accounts')} />
}

function TileStatus({ moduleId }: { moduleId: OptionalModuleId }) {
  switch (moduleId) {
    case 'academics':
      return <AcademicsTileStatus />
    case 'namaz':
      return <NamazTileStatus />
    case 'ramadan':
      return <RamadanTileStatus />
    case 'money':
      return <MoneyTileStatus />
    case 'guitar':
      return <GuitarTileStatus />
    case 'notes':
      return <NotesTileStatus />
    case 'accounts':
      return <AccountsTileStatus />
    default:
      return null
  }
}

function TileStatusLine({ text }: { text: string }) {
  return (
    <span className="mt-0.5 block max-w-full truncate label-text leading-relaxed text-muted">{text}</span>
  )
}

/** Apps screen (Phase 18b): enabled module tiles + quiet always-here links. */
export function AppsPage({ onNavigate }: { onNavigate: Navigate }) {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()

  // Simple/Full one-tap mode (batch 2): the existing presets, brought to
  // the front door. Data is never deleted, only modules hide/show.
  const allOff = OPTIONAL_MODULE_IDS.every((id) => !isModuleOn(settings.modules, id))
  const allOn = OPTIONAL_MODULE_IDS.every((id) => isModuleOn(settings.modules, id))
  async function applyMode(preset: 'minimal' | 'everything') {
    await updateSettings({
      modules: { ...settings.modules, enabled: enabledForPreset(preset) }
    })
  }
  const enabledTiles = TILE_MODULES.filter((id) => isModuleOn(settings.modules, id))
  const recent = [...Object.entries(settings.modules.lastUsed)]
    .filter(([id]) => (TILE_MODULES as string[]).includes(id) && isModuleOn(settings.modules, id as OptionalModuleId))
    .sort((a, b) => (a[1] < b[1] ? 1 : -1))
    .slice(0, 3)
    .map(([id]) => id as OptionalModuleId)

  const quiet: Array<{ page: Page; labelKey: string; hintKey: string; Icon: typeof GearSix }> = [
    { page: 'settings', labelKey: 'nav.settings', hintKey: 'apps.settingsHint', Icon: GearSix },
    { page: 'backup', labelKey: 'pages.backup', hintKey: 'apps.backupHint', Icon: ClockCounterClockwise },
    { page: 'about', labelKey: 'pages.about', hintKey: 'apps.aboutHint', Icon: Info },
    { page: 'whatsnew', labelKey: 'pages.whatsnew', hintKey: 'apps.whatsNewHint', Icon: Sparkle },
    { page: 'vault', labelKey: 'vault.title', hintKey: 'apps.vaultHint', Icon: LockSimple }
  ]

  return (
    <div className="space-y-5">
      {!isDemoMode() && (
        <section aria-label={t('apps.modeTitle')}>
          <SectionLabel>{t('apps.modeTitle')}</SectionLabel>
          <Card className="mt-2">
            <div className="px-4 pb-4 pt-4">
              <div className="flex flex-wrap gap-2" role="group" aria-label={t('apps.modeTitle')}>
                <button
                  type="button"
                  aria-pressed={allOff}
                  onClick={() => void applyMode('minimal')}
                  className={`focus-ring inline-flex min-h-[44px] items-center rounded-full border px-3.5 text-sm font-medium transition-colors ${allOff ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted hover:text-ink'}`}
                >
                  {t('apps.modeSimple')}
                </button>
                <button
                  type="button"
                  aria-pressed={allOn}
                  onClick={() => void applyMode('everything')}
                  className={`focus-ring inline-flex min-h-[44px] items-center rounded-full border px-3.5 text-sm font-medium transition-colors ${allOn ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted hover:text-ink'}`}
                >
                  {t('apps.modeFull')}
                </button>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-muted">{t('apps.modeHint')}</p>
            </div>
          </Card>
        </section>
      )}

      {recent.length > 0 && (
        <section aria-label={t('apps.recentlyUsed')}>
          <SectionLabel>{t('apps.recentlyUsed')}</SectionLabel>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {recent.map((id) => {
              const Icon = MODULES[id].icon
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onNavigate(TILE_PAGES[id] ?? 'apps')}
                  className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-sm text-ink transition-colors hover:border-accent/40 hover:text-accent-text"
                >
                  <Icon size={15} aria-hidden="true" />
                  {t(MODULES[id].labelKey)}
                </button>
              )
            })}
          </div>
        </section>
      )}

      <section aria-label={t('apps.title')}>
        <p className="mb-2 label-text text-muted">{t('apps.question')}</p>
        <div className="grid grid-cols-2 gap-2.5">
          {enabledTiles.map((id, index) => {
            const definition = MODULES[id]
            const Icon = definition.icon
            const spansRow = enabledTiles.length % 2 === 1 && index === enabledTiles.length - 1
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(TILE_PAGES[id] ?? 'apps')}
                className={`focus-ring flex min-h-[96px] min-w-0 flex-col items-start rounded-[6px] border border-line bg-surface px-4 py-3.5 text-left transition-colors hover:border-accent/40 ${spansRow ? 'col-span-2' : ''}`}
              >
                <span className="grid h-10 w-10 place-items-center rounded-full border border-line text-accent-text">
                  <Icon size={19} aria-hidden="true" />
                </span>
                <span className="mt-2 text-sm font-medium text-ink">{t(definition.labelKey)}</span>
                <TileStatus moduleId={id} />
              </button>
            )
          })}
        </div>
        {enabledTiles.length === 0 && (
          <Card>
            <p className="px-4 py-6 text-center text-sm text-muted">{t('modules.settings.desc')}</p>
          </Card>
        )}
      </section>

      <section aria-label={t('apps.quietSection')}>
        <SectionLabel>{t('apps.quietSection')}</SectionLabel>
        <Card className="mt-2">
          <ul className="divide-y divide-line">
            {quiet.map(({ page, labelKey, hintKey, Icon }) => (
              <li key={page}>
                <button
                  type="button"
                  onClick={() => onNavigate(page)}
                  className="focus-ring flex min-h-[44px] w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2"
                >
                  <Icon size={17} className="shrink-0 text-muted" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-ink">{t(labelKey)}</span>
                    <span className="mt-0.5 block label-text text-muted">{t(hintKey)}</span>
                  </span>
                </button>
              </li>
            ))}
            {!isDemoMode() && (
              <li>
                <button
                  type="button"
                  onClick={() => startDemo({ language: settings.language, theme: settings.theme, accentColor: settings.accentColor, fontSize: settings.fontSize })}
                  className="focus-ring flex min-h-[44px] w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2"
                >
                  <Flask size={17} className="shrink-0 text-muted" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-ink">{t('apps.tryDemo')}</span>
                    <span className="mt-0.5 block label-text leading-relaxed text-muted">{t('apps.demoHint')}</span>
                  </span>
                </button>
              </li>
            )}
          </ul>
        </Card>
      </section>

      <p className="flex items-center gap-1.5 label-text text-muted">
        <GraduationCap size={11} aria-hidden="true" />
        <SquaresFour size={11} aria-hidden="true" />
        {t('modules.safe')}
      </p>
    </div>
  )
}
