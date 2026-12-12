import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowRight, FolderSimple, Play, PushPin } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { getMeta } from '../../db/actions'
import { useSettings } from '../../hooks/useSettings'
import { useTimer } from '../../hooks/useTimer'
import { parseWeeklyFocus } from '../../lib/weeklyFocus'
import { startOfWeek } from '../../lib/stats'
import { todayKey } from '../../lib/dates'
import type { Page } from '../../types'
import { Card, SectionLabel } from '../ui/Card'
import { Button } from '../ui/Button'

interface WeeklyFocusCardProps {
  onNavigate: (page: Page) => void
  onPick: () => void
}

export function WeeklyFocusCard({ onNavigate, onPick }: WeeklyFocusCardProps) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const { state, start } = useTimer()
  const weekStart = startOfWeek(todayKey(), settings.weekStartsOn)
  const focusRaw = useLiveQuery(() => getMeta('weeklyFocus'), [])

  const projects = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows
      .filter((item) => item.kind === 'project' && !item.done)
      .sort((a, b) => a.title.localeCompare(b.title))
  }, []) ?? []

  const focus = parseWeeklyFocus(focusRaw)
  const project =
    focus?.weekStart === weekStart && focus.projectId != null
      ? projects.find((item) => item.id === focus.projectId) ?? null
      : null

  function startFocus() {
    if (!project) return
    if (state.status === 'idle') {
      start({
        phase: 'focus',
        category: settings.categories.includes(state.category)
          ? state.category
          : settings.categories[0] ?? 'Study',
        projectId: project.id,
        linkedTaskId: null
      })
    }
    onNavigate('focus')
  }

  return (
    <Card className="relative overflow-hidden rounded-[6px] border-accent/35">
      <span className="absolute inset-y-0 left-0 w-[3px] bg-accent" aria-hidden="true" />
      <div className="px-4 pb-3 pt-4">
        <div className="flex items-center justify-between gap-3">
          <SectionLabel>{t('weeklyFocus.section')}</SectionLabel>
          {project && (
            <button
              type="button"
              onClick={onPick}
              className="shrink-0 text-[11px] text-muted transition-colors hover:text-accent-text focus-ring"
            >
              {t('weeklyFocus.change')}
            </button>
          )}
        </div>

        {project ? (
          <>
            <h2 className="selectable mt-2 font-display text-[24px] leading-tight">{project.title}</h2>
            {project.nextStep ? (
              <p className="selectable mt-2 flex items-start gap-2 border-l-2 border-accent pl-3 text-[14px] leading-snug text-ink">
                <PushPin size={13} weight="fill" className="mt-1 shrink-0 text-accent-text" />
                {project.nextStep}
              </p>
            ) : (
              <p className="mt-2 text-[12px] text-muted">{t('weeklyFocus.pinNextStep')}</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={startFocus}>
                <Play size={13} weight="fill" /> {t('weeklyFocus.startFocus')}
              </Button>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="inline-flex items-center gap-1 text-[11px] text-muted transition-colors hover:text-ink focus-ring"
              >
                <FolderSimple size={12} /> {t('weeklyFocus.openProject')}
              </button>
            </div>
          </>
        ) : projects.length === 0 ? (
          <>
            <h2 className="mt-2 font-display text-[22px] leading-tight">{t('weeklyFocus.createFirstHeading')}</h2>
            <p className="mt-1.5 text-[12px] leading-relaxed text-muted">{t('weeklyFocus.createFirstBody')}</p>
            <Button size="sm" className="mt-3" onClick={() => onNavigate('projects')}>
              <FolderSimple size={13} /> {t('weeklyFocus.createProject')}
            </Button>
          </>
        ) : (
          <>
            <h2 className="mt-2 font-display text-[22px] leading-tight">{t('weeklyFocus.chooseHeading')}</h2>
            <p className="mt-1.5 text-[12px] leading-relaxed text-muted">{t('weeklyFocus.chooseBody')}</p>
            <Button size="sm" className="mt-3" onClick={onPick}>
              <PushPin size={13} /> {t('weeklyFocus.chooseFocus')}
            </Button>
          </>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5">
        <p className="text-[10px] uppercase tracking-[0.16em] text-muted">{t('weeklyFocus.weekLabel')}</p>
        <button
          type="button"
          onClick={() => onNavigate('week')}
          className="inline-flex items-center gap-1 text-[11px] text-ink transition-colors hover:text-accent-text focus-ring"
        >
          {t('weeklyFocus.summaryLink')} <ArrowRight size={12} />
        </button>
      </div>
    </Card>
  )
}
