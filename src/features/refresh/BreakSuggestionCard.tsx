import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { breakActivityAt, nextBreakIndex } from './breaks'
import { BreakActivityCard } from './BreaksTab'
import { Card } from '../../components/ui/Card'

/**
 * One calm suggestion during a Pomodoro break. Rotation is deterministic and
 * never repeats the previous activity.
 */
export function BreakSuggestionCard({ seed }: { seed: number }) {
  const { t } = useTranslation()
  const [index, setIndex] = useState(() => nextBreakIndex(null, seed))
  const [previous, setPrevious] = useState<number | null>(null)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    setIndex(nextBreakIndex(null, seed))
    setPrevious(null)
    setDismissed(false)
  }, [seed])

  if (dismissed) return null

  function another() {
    setPrevious(index)
    setIndex(nextBreakIndex(index, seed + index + 1))
  }

  return (
    <Card className="border-accent/25">
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <span className="label-text font-semibold uppercase tracking-label text-accent-text">
          {t('refresh.breaks.suggestion')}
        </span>
      </div>
      <BreakActivityCard id={breakActivityAt(index)} />
      <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3">
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="min-h-[44px] rounded-full border border-accent bg-accent px-3 label-text font-medium text-on-accent focus-ring"
        >
          {t('refresh.breaks.doIt')}
        </button>
        <button
          type="button"
          onClick={another}
          className="min-h-[44px] rounded-full border border-line px-3 label-text text-ink focus-ring"
        >
          {t('refresh.breaks.another')}
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="min-h-[44px] rounded-full px-3 label-text text-muted focus-ring"
        >
          {t('refresh.breaks.skip')}
        </button>
      </div>
      <span className="sr-only" data-previous={previous ?? ''} />
    </Card>
  )
}
