import { useTranslation } from 'react-i18next'
import { MoonStars } from '@phosphor-icons/react'
import { useSettings } from '../../hooks/useSettings'
import { Card, SectionLabel } from '../ui/Card'
import { cn } from '../../lib/cn'

function Row({ label, hint, checked, onText, offText, onChange }: { label: string; hint?: string; checked: boolean; onText: string; offText: string; onChange: (value: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xs px-1 py-2 text-left focus-ring"
    >
      <span>
        <span className="block label-text text-ink">{label}</span>
        {hint && <span className="mt-0.5 block label-text leading-relaxed text-muted">{hint}</span>}
      </span>
      <span className={cn('relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-accent' : 'bg-line')} aria-hidden="true">
        <span className={cn('absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-surface transition-transform', checked && 'translate-x-[20px]')} />
      </span>
      <span className="sr-only">{checked ? onText : offText}</span>
    </button>
  )
}

export function RamadanSettingsCard() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const ram = settings.ramadan

  function patch(next: Partial<typeof ram>) {
    void updateSettings({ ramadan: { ...ram, ...next } })
  }

  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>{t('ramadan.section')}</SectionLabel>
        <h2 className="mt-2 flex items-center gap-2 font-display text-[1.1875rem] leading-tight text-ink">
          <MoonStars size={18} aria-hidden="true" /> {t('ramadan.title')}
        </h2>
      </div>
      <div className="px-4 py-4">
        <label className="block">
          <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('ramadan.modeLabel')}</span>
          <select
            value={ram.mode}
            onChange={(event) => patch({ mode: event.target.value === 'on' || event.target.value === 'off' ? event.target.value : 'auto' })}
            className="min-h-[44px] w-full rounded-xs border border-line bg-field px-3 text-sm text-ink focus-ring"
          >
            <option value="auto">{t('ramadan.modeAuto')}</option>
            <option value="on">{t('ramadan.modeOn')}</option>
            <option value="off">{t('ramadan.modeOff')}</option>
          </select>
        </label>
        <div className="mt-3 divide-y divide-line">
          <Row onText={t('common.on')} offText={t('common.off')} label={t('ramadan.pauseAtSehri')} checked={ram.pauseAtSehriIftar} onChange={(value) => patch({ pauseAtSehriIftar: value })} />
          <Row onText={t('common.on')} offText={t('common.off')} label={t('ramadan.weeklyInclude')} checked={ram.weeklyIncludeRamadan} onChange={(value) => patch({ weeklyIncludeRamadan: value })} />
          <Row onText={t('common.on')} offText={t('common.off')} label={t('ramadan.shareInclude')} checked={ram.shareIncludeRamadan} onChange={(value) => patch({ shareIncludeRamadan: value })} />
          <Row onText={t('common.on')} offText={t('common.off')} label={t('ramadan.includeTaraweehIcs')} checked={ram.taraweehInIcs} onChange={(value) => patch({ taraweehInIcs: value })} />
        </div>
        <p className="mt-2 label-text leading-relaxed text-muted">{t('ramadan.qazaTitle')}: {t('ramadan.qazaBody', { count: ram.qazaCount })}</p>
      </div>
    </Card>
  )
}
