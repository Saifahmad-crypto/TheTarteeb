import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MusicNotes, Waveform, WaveTriangle } from '@phosphor-icons/react'
import type { Page } from '../types'
import { cn } from '../lib/cn'
import { AmbientTab } from '../features/refresh/AmbientTab'
import { BreaksTab } from '../features/refresh/BreaksTab'
import { MetronomeTab } from '../features/refresh/MetronomeTab'
import { SectionLabel } from '../components/ui/Card'

type RefreshTab = 'sounds' | 'breaks' | 'metronome'

export function RefreshPage({
  onNavigate: _onNavigate,
  initialTab = null,
  hideTabs = false
}: {
  onNavigate: (page: Page, options?: { category?: string }) => void
  initialTab?: string | null
  /** Hide the page's own tab bar when the Focus shell drives the tabs. */
  hideTabs?: boolean
}) {
  const { t } = useTranslation()
  const propTab: RefreshTab =
    initialTab === 'metronome' || initialTab === 'breaks' || initialTab === 'sounds' ? initialTab : 'sounds'
  const [tab, setTab] = useState<RefreshTab>(propTab)

  useEffect(() => {
    setTab(propTab)
  }, [propTab])

  const tabs: Array<{ key: RefreshTab; label: string; Icon: typeof MusicNotes }> = [
    { key: 'sounds', label: t('refresh.tabSounds'), Icon: MusicNotes },
    { key: 'breaks', label: t('refresh.tabBreaks'), Icon: WaveTriangle },
    { key: 'metronome', label: t('refresh.tabMetronome'), Icon: Waveform }
  ]

  return (
    <div className="space-y-4">
      <div className="px-1">
        <SectionLabel>{t('refresh.section')}</SectionLabel>
        <h1 className="mt-2 font-display text-[1.625rem] leading-tight">{t('refresh.heading')}</h1>
        <p className="mt-1 text-sm leading-relaxed text-muted">{t('refresh.intro')}</p>
      </div>

      {!hideTabs && (
      <div className="flex gap-1 overflow-x-auto" role="tablist" aria-label={t('refresh.section')}>
        {tabs.map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              'inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-ring',
              tab === key
                ? 'border-accent bg-accent-soft text-accent-text'
                : 'border-line text-muted hover:border-accent/50 hover:text-accent-text'
            )}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>
      )}

      {tab === 'sounds' && <AmbientTab />}
      {tab === 'breaks' && <BreaksTab />}
      {tab === 'metronome' && <MetronomeTab />}
    </div>
  )
}
