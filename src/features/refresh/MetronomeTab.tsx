import { useTranslation } from 'react-i18next'
import { Minus, Plus } from '@phosphor-icons/react'
import { useMetronome } from './useMetronome'
import { clampBpm } from './metronome'
import { Toggle } from './AmbientTab'
import { cn } from '../../lib/cn'
import { Card, SectionLabel } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'

const SIGNATURES: Array<{ label: string; beats: number }> = [
  { label: '2/4', beats: 2 },
  { label: '3/4', beats: 3 },
  { label: '4/4', beats: 4 },
  { label: '6/8', beats: 6 }
]

export function MetronomeTab() {
  const { t } = useTranslation()
  const { running, currentBeat, start, stop, tap, patch, metro } = useMetronome()

  return (
    <div className="space-y-3">
      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('refresh.metronome.tempo')}</SectionLabel>
        </div>
        <div className="px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => patch({ bpm: clampBpm(metro.bpm - 1) })}
              aria-label={t('refresh.metronome.slower')}
              className="grid h-11 w-11 place-items-center rounded-full border border-line text-ink focus-ring"
            >
              <Minus size={16} />
            </button>
            <input
              type="number"
              min={30}
              max={300}
              value={metro.bpm}
              onChange={(event) => patch({ bpm: clampBpm(Number(event.target.value)) })}
              aria-label={t('refresh.metronome.bpm')}
              className="h-11 w-20 rounded-xs border border-field-line bg-field text-center font-display text-lg tabular-nums text-ink focus-ring"
            />
            <button
              type="button"
              onClick={() => patch({ bpm: clampBpm(metro.bpm + 1) })}
              aria-label={t('refresh.metronome.faster')}
              className="grid h-11 w-11 place-items-center rounded-full border border-line text-ink focus-ring"
            >
              <Plus size={16} />
            </button>
            <button
              type="button"
              onClick={tap}
              className="ml-auto min-h-[44px] rounded-full border border-accent/50 px-3 label-text text-accent-text focus-ring"
            >
              {t('refresh.metronome.tap')}
            </button>
          </div>
          <input
            type="range"
            min={30}
            max={300}
            value={metro.bpm}
            onChange={(event) => patch({ bpm: Number(event.target.value) })}
            aria-label={t('refresh.metronome.bpm')}
            className="mt-2 min-h-[44px] w-full accent-accent"
          />
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('refresh.metronome.signature')}</SectionLabel>
        </div>
        <div className="space-y-3 px-4 py-3">
          <div className="flex flex-wrap gap-2">
            {SIGNATURES.map((sig) => (
              <button
                key={sig.label}
                type="button"
                onClick={() => patch({ beatsPerBar: sig.beats })}
                aria-pressed={metro.beatsPerBar === sig.beats}
                className={cn(
                  'min-h-[44px] rounded-full border px-3 label-text font-medium focus-ring',
                  metro.beatsPerBar === sig.beats
                    ? 'border-accent bg-accent-soft text-accent-text'
                    : 'border-line text-muted hover:border-accent/50'
                )}
              >
                {sig.label}
              </button>
            ))}
          </div>

          {/* Beat dots */}
          <div className="flex flex-wrap items-center gap-1.5" aria-hidden="true">
            {Array.from({ length: metro.beatsPerBar }).map((_, index) => (
              <span
                key={index}
                className={cn(
                  'h-2.5 w-2.5 rounded-full transition-colors',
                  running && currentBeat === index ? 'bg-accent' : 'bg-line'
                )}
              />
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => patch({ subdivision: metro.subdivision === 'quarter' ? 'eighth' : 'quarter' })}
              className="min-h-[44px] rounded-full border border-line px-3 label-text text-muted focus-ring"
            >
              {metro.subdivision === 'quarter' ? t('refresh.metronome.quarter') : t('refresh.metronome.eighth')}
            </button>
            <button
              type="button"
              onClick={() => patch({ sound: metro.sound === 'click' ? 'wood' : 'click' })}
              className="min-h-[44px] rounded-full border border-line px-3 label-text text-muted focus-ring"
            >
              {metro.sound === 'click' ? t('refresh.metronome.soundClick') : t('refresh.metronome.soundWood')}
            </button>
          </div>

          <Toggle
            label={t('refresh.metronome.accent')}
            checked={metro.accent}
            onChange={(value) => patch({ accent: value })}
          />
          <Toggle
            label={t('refresh.metronome.vibration')}
            checked={metro.vibration}
            onChange={(value) => patch({ vibration: value })}
          />

          <div>
            <span className="label-text uppercase tracking-label text-label">{t('refresh.metronome.volume')}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={metro.volume}
              onChange={(event) => patch({ volume: Number(event.target.value) })}
              aria-label={t('refresh.metronome.volume')}
              className="min-h-[44px] w-full accent-accent"
            />
          </div>
        </div>

        <div className="border-t border-line px-4 py-3">
          <Button className="w-full" onClick={running ? stop : start} disabled={false}>
            {running ? t('refresh.metronome.stop') : t('refresh.metronome.start')}
          </Button>
          <p className="mt-2 label-text leading-relaxed text-muted">{t('refresh.metronome.note')}</p>
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-2 px-4 pt-4">
          <SectionLabel>{t('refresh.metronome.presets')}</SectionLabel>
          <button
            type="button"
            onClick={() =>
              patch({
                presets: [
                  ...metro.presets,
                  { name: `${metro.bpm} ${metro.beatsPerBar}/4`, bpm: metro.bpm, beatsPerBar: metro.beatsPerBar }
                ].slice(0, 5)
              })
            }
            className="min-h-[44px] label-text text-accent-text focus-ring"
          >
            {t('refresh.metronome.savePreset')}
          </button>
        </div>
        <ul className="px-4 py-3">
          {metro.presets.length === 0 ? (
            <li className="label-text text-muted">{t('refresh.metronome.noPresets')}</li>
          ) : (
            metro.presets.map((preset, index) => (
              <li key={`${preset.name}-${index}`} className="flex items-center gap-2 border-t border-line/70 py-1 first:border-t-0">
                <button
                  type="button"
                  onClick={() => patch({ bpm: preset.bpm, beatsPerBar: preset.beatsPerBar })}
                  className="min-h-[44px] min-w-0 flex-1 truncate text-left label-text text-ink focus-ring"
                >
                  {preset.name} · {preset.bpm} BPM · {preset.beatsPerBar}/4
                </button>
                <button
                  type="button"
                  onClick={() => patch({ presets: metro.presets.filter((_, i) => i !== index) })}
                  className="min-h-[44px] px-2 label-text text-muted hover:text-danger focus-ring"
                >
                  ✕
                </button>
              </li>
            ))
          )}
        </ul>
      </Card>
    </div>
  )
}
