import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Drop, Eye, Hand, PersonSimpleWalk, Smiley, Wind } from '@phosphor-icons/react'
import type { BreakActivityId } from './breaks'
import { BREAK_ACTIVITIES } from './breaks'
import { cn } from '../../lib/cn'
import { Card, SectionLabel } from '../../components/ui/Card'

const META: Record<BreakActivityId, { key: string; Icon: typeof Drop }> = {
  water: { key: 'refresh.breaks.water', Icon: Drop },
  eyes2020: { key: 'refresh.breaks.eyes', Icon: Eye },
  neck: { key: 'refresh.breaks.neck', Icon: Smiley },
  wrist: { key: 'refresh.breaks.wrist', Icon: Hand },
  walk: { key: 'refresh.breaks.walk', Icon: PersonSimpleWalk },
  breathing: { key: 'refresh.breaks.breathing', Icon: Wind }
}

function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduce(media.matches)
    const onChange = () => setReduce(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return reduce
}

function EyeCountdown() {
  const { t } = useTranslation()
  const [left, setLeft] = useState(20)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    if (!running) return
    if (left <= 0) {
      setRunning(false)
      return
    }
    const timer = window.setTimeout(() => setLeft((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [running, left])

  return (
    <div className="mt-2 flex items-center gap-2">
      <span className="font-display text-lg tabular-nums text-accent-text" aria-live="polite">{left}s</span>
      <button
        type="button"
        onClick={() => {
          if (left <= 0) setLeft(20)
          setRunning((value) => !value)
        }}
        className="min-h-[44px] rounded-full border border-accent/50 px-3 label-text text-accent-text focus-ring"
      >
        {running ? t('refresh.breaks.pause') : t('refresh.breaks.start')}
      </button>
    </div>
  )
}

function Breathing() {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  if (reduce) {
    return <p className="mt-2 label-text text-muted">{t('refresh.breaks.breathingText')}</p>
  }
  return (
    <div className="mt-2 flex items-center gap-3">
      <span className="breathe h-10 w-10 rounded-full bg-accent/30" aria-hidden="true" />
      <span className="label-text text-muted">{t('refresh.breaks.breathingHint')}</span>
    </div>
  )
}

export function BreakActivityBody({ id }: { id: BreakActivityId }) {
  if (id === 'eyes2020') return <EyeCountdown />
  if (id === 'breathing') return <Breathing />
  return null
}

export function BreakActivityCard({
  id,
  className
}: {
  id: BreakActivityId
  className?: string
}) {
  const { t } = useTranslation()
  const { key, Icon } = META[id]
  return (
    <div className={cn('px-4 py-3', className)}>
      <p className="flex items-center gap-2 label-text font-semibold uppercase tracking-label text-label">
        <Icon size={15} /> {t(`${key}.title`)}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-muted">{t(`${key}.body`)}</p>
      <BreakActivityBody id={id} />
    </div>
  )
}

export function BreaksTab() {
  const { t } = useTranslation()
  return (
    <div className="space-y-3">
      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('refresh.breaks.heading')}</SectionLabel>
          <p className="mt-1 label-text leading-relaxed text-muted">{t('refresh.breaks.intro')}</p>
        </div>
        <div className="divide-y divide-line">
          {BREAK_ACTIVITIES.map((id) => (
            <BreakActivityCard key={id} id={id} />
          ))}
        </div>
      </Card>
    </div>
  )
}
